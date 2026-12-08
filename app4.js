/* ---- version 4: feed records, accounts, documents, updates and help ---- */
var dv = "menu";
var FT = ["Layers mash", "Growers mash", "Chick mash", "Maize bran", "Soya", "Fish meal (omena)", "Limestone or shells", "Supplement or premix", "Other"];
function perSel() {
  var h = '<label>Period</label><select onchange="rp=this.value;render()">';
  [["month", "This month"], ["30", "Last 30 days"], ["all", "All records"]].forEach(function (o) { h += '<option value="' + o[0] + '"' + (rp === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; });
  return h + "</select>";
}
function perStart() { var td = today(); return rp === "month" ? td.slice(0, 8) + "01" : rp === "30" ? plus(td, -29) : "0000-00-00"; }
function perName() { return rp === "month" ? "This month" : rp === "30" ? "Last 30 days" : "All records"; }
function money0(n) { return Math.round(n).toLocaleString(); }
function openDocs() { dv = "menu"; go("docs"); }

/* feed records */
function feedLive() {
  var kg = num("frk"), c = num("frc"), b = birdsOn($("frd").value || today());
  $("frv").innerHTML = row("Cost per kg", kg > 0 && c > 0 ? money(c / kg) : "-") + row("Feed per bird", kg > 0 && b > 0 ? Math.round(kg * 1000 / b) + " g" : "-");
}
function saveFeedRec() {
  var d = $("frd").value || today(), kg = num("frk"), c = num("frc"), t = $("frt").value.trim() || "Not stated";
  if (kg <= 0) { alert("Enter the quantity in kg."); return; }
  var rec = { t: "feed", d: d, kg: kg, cost: c, type: t, note: $("frn").value.trim() };
  push(rec);
  if (c > 0) push({ t: "cost", d: d, what: "Feed", amt: c, fid: rec.id });
  save(); render();
}
views.feedrec = function () {
  var F = ofType("feed"), mo = today().slice(0, 7), g = {};
  var h = "<h2>Feed records</h2>" + dateField("frd");
  h += '<label>Type of feed</label><input type="text" id="frt" list="fts" placeholder="Choose or type"><datalist id="fts">' + FT.map(function (o) { return '<option value="' + o + '">'; }).join("") + "</datalist>";
  h += '<div class="two"><div><label>Quantity (kg)</label><input type="number" step="any" id="frk" inputmode="decimal" min="0" oninput="feedLive()"></div>';
  h += '<div><label>Cost (' + esc(db.s.cur) + ')</label><input type="number" id="frc" inputmode="numeric" min="0" oninput="feedLive()"></div></div>';
  h += '<label>Notes for this feed</label><input type="text" id="frn" placeholder="e.g. supplier, brand, how the birds took it">';
  h += '<div class="pv" id="frv"></div><button class="btn" onclick="saveFeedRec()">Save feed record</button>';
  h += "<h3>Money spent on feed</h3>" + row("This month", money(sum(F.filter(function (x) { return x.d.slice(0, 7) === mo; }), function (x) { return x.cost; })), "neg") + row("All time", money(sum(F, function (x) { return x.cost; })), "neg");
  F.forEach(function (x) { var k = x.type || "Not stated"; g[k] = g[k] || { n: 0, kg: 0, c: 0 }; g[k].n++; g[k].kg += x.kg; g[k].c += x.cost || 0; });
  h += "<h3>Types of feed used</h3>";
  h += Object.keys(g).length ? '<table class="t"><tr><th>Type</th><th>Times</th><th>Kg</th><th>Cost</th></tr>' + Object.keys(g).sort().map(function (k) {
    return "<tr><td>" + esc(k) + "</td><td>" + g[k].n + "</td><td>" + Math.round(g[k].kg * 10) / 10 + "</td><td>" + money0(g[k].c) + "</td></tr>";
  }).join("") + "</table>" : '<p class="empty">No feed recorded yet.</p>';
  return h + "<h3>Feed history</h3>" + list(F, true);
};

/* accounts */
views.accounts = function () {
  var f = perStart(), td = today();
  var S = ofType("sale").filter(function (x) { return x.d >= f && x.d <= td; }), C = ofType("cost").filter(function (x) { return x.d >= f && x.d <= td; });
  function grp(a) { var g = {}; a.forEach(function (x) { g[x.what] = (g[x.what] || 0) + x.amt; }); return g; }
  var gi = grp(S), ge = grp(C), ti = sum(S, amt), te = sum(C, amt), pr = ti - te;
  var h = "<h2>Accounts</h2>" + perSel() + "<h3>Income</h3>";
  Object.keys(gi).forEach(function (k) { h += row(esc(k), money(gi[k]), "pos"); });
  h += row("Total income", money(ti), "pos") + "<h3>Expenses</h3>";
  Object.keys(ge).forEach(function (k) { h += row(esc(k) + (te ? " (" + Math.round(ge[k] / te * 100) + "%)" : ""), money(ge[k]), "neg"); });
  h += row("Total expenses", money(te), "neg") + "<h3>Result</h3>" + row("Profit", money(pr), pr >= 0 ? "pos" : "neg");
  if (ti > 0) h += row("Profit margin", Math.round(pr / ti * 100) + "%");
  var et = S.filter(function (x) { return x.what === "Eggs (trays)"; }), q = sum(et, function (x) { return x.q; });
  if (q > 0) h += row("Average price per tray", money(sum(et, amt) / q));
  var td0 = today(), y = Number(td0.slice(0, 4)), m = Number(td0.slice(5, 7)), i, rows = "";
  for (i = 5; i >= 0; i--) {
    var mm = m - i, yy = y; while (mm < 1) { mm += 12; yy--; }
    var key = yy + "-" + p2(mm);
    var a = sum(db.r.filter(function (x) { return x.t === "sale" && x.d.slice(0, 7) === key; }), amt), b = sum(db.r.filter(function (x) { return x.t === "cost" && x.d.slice(0, 7) === key; }), amt);
    rows += "<tr><td>" + key + "</td><td>" + money0(a) + "</td><td>" + money0(b) + '</td><td class="' + (a - b >= 0 ? "pos" : "neg") + '">' + money0(a - b) + "</td></tr>";
  }
  return h + '<h3>Last 6 months</h3><table class="t"><tr><th>Month</th><th>Income</th><th>Expenses</th><th>Profit</th></tr>' + rows + "</table>";
};

/* documents */
function docButtons() { return '<button class="btn" onclick="window.print()">Print or save as PDF</button><button class="btn alt" onclick="dv=\'menu\';render()">Back to documents</button>'; }
function statementDoc() {
  var f = perStart(), td = today(), bal = 0, ti = 0, te = 0;
  var rec = db.r.filter(function (x) { return (x.t === "sale" || x.t === "cost") && x.d >= f && x.d <= td; }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
  var rows = rec.map(function (x) {
    var inn = x.t === "sale"; bal += inn ? x.amt : -x.amt; if (inn) ti += x.amt; else te += x.amt;
    return "<tr><td>" + x.d.slice(5) + "</td><td>" + esc(x.what) + "</td><td>" + (inn ? money0(x.amt) : "") + "</td><td>" + (!inn ? money0(x.amt) : "") + "</td><td>" + money0(bal) + "</td></tr>";
  }).join("");
  return '<div class="doc"><h2>' + esc(db.s.name) + "</h2><p style=\"margin:4px 0\">Statement of transactions<br>" + perName() + " (to " + td + ")<br>Amounts in " + esc(db.s.cur) + "</p>" +
    (rec.length ? '<table class="t"><tr><th>Date</th><th>Details</th><th>In</th><th>Out</th><th>Balance</th></tr>' + rows + "</table>" : '<p class="empty">No transactions in this period.</p>') +
    row("Total in", money(ti), "pos") + row("Total out", money(te), "neg") + row("Net", money(ti - te), ti - te >= 0 ? "pos" : "neg") + "</div>" + docButtons();
}
function receiptDoc(id) {
  var x = db.r.filter(function (r) { return r.id === id; })[0];
  if (!x) { dv = "menu"; return views.docs(); }
  var no = "R-" + x.d.replace(/-/g, "") + "-" + String(id).slice(-4).toUpperCase();
  return '<div class="doc"><h2>' + esc(db.s.name) + '</h2><p style="margin:0 0 8px">Sales receipt</p>' + row("Receipt no.", no) + row("Date", nice(x.d)) +
    row("Item", esc(x.what)) + row("Quantity", x.q) + row("Price each", money(x.p)) + row("Total", money(x.amt)) + '<p class="note">Thank you.</p></div>' + docButtons();
}
views.docs = function () {
  if (dv === "statement") return statementDoc();
  if (dv.indexOf("rc:") === 0) return receiptDoc(dv.slice(3));
  var S = ofType("sale");
  var h = "<h2>Documents</h2>" + '<p class="note" style="margin-top:0">Open a document, tap Print or save as PDF, then choose Save as PDF as the printer.</p>' + perSel();
  h += '<button class="btn" onclick="dv=\'statement\';render()">Transactions statement</button><h3>Receipts for sales</h3>';
  return h + (S.length ? "<ul>" + S.slice(0, 30).map(function (x) {
    return "<li><div><b>" + money(x.amt) + " " + esc(x.what) + '</b><span class="m">' + x.d + " - " + x.q + " x " + money(x.p) + "</span></div><button class=\"x\" style=\"font-size:15px;color:var(--rust)\" onclick=\"dv='rc:" + x.id + "';render()\">Receipt</button></li>";
  }).join("") + "</ul>" : '<p class="empty">No sales recorded yet.</p>');
};

/* updates and help */
function sec(title, items) { return "<details><summary>" + title + "</summary><ul>" + items.map(function (i) { return "<li>" + i + "</li>"; }).join("") + "</ul></details>"; }
views.updates = function () {
  return "<h2>Updates and tips</h2>" + '<p class="note" style="margin-top:0">General guidance for layer farms. It does not replace advice from your vet or local extension officer.</p>' +
    sec("This week's checklist", ["Check every drinker and feeder, and clean them.", "Fix wet litter and roof leaks.", "Count the birds and record any deaths.", "Check the Health tab for vaccines coming due.", "Check feed stock for the next 2 weeks.", "Save a backup file from the menu."]) +
    sec("Healthy numbers (a guide)", ["Laying rate depends on breed and age. Good commercial layers often reach 85 to 95 eggs per 100 hens a day at peak. Local breeds lay much less.", "A fall of 10 points or more within a few days is a warning. Check water, feed, heat, light and health.", "Commercial layers eat about 110 to 125 g of feed a day each. The app shows your grams per bird.", "A few deaths in a month can happen. Many deaths in one day is an emergency, so call a vet."]) +
    sec("Dry season", ["Give cool, clean water all day and add shade.", "Heat lowers laying, so feed in the cooler hours.", "Watch for mites and lice, and keep the house well ventilated."]) +
    sec("Rainy season", ["Wet litter causes coccidiosis and chest problems, so keep it dry.", "Store feed dry and off the floor. Throw away mouldy feed.", "Check roofs and drainage around the house."]) +
    sec("What is new in this app (version 4)", ["Owner password with encryption, plus fingerprint or face unlock where the phone supports it.", "Feed records with types, cost and notes.", "Accounts, and documents you can save as PDF.", "Help and tips for layers.", "After an update, close the app and open it twice."]);
};
views.help = function () {
  return "<h2>Help for layers</h2>" + '<p class="note" style="margin-top:0">Tap a part to open it. Guide only. Ask your vet or extension officer for advice on your own farm.</p>' +
    sec("Using this app, part by part", ["Home: today's laying rate, birds, eggs, feed and this month's money.", "Flock: add birds, record deaths, sales and culls, and the daily feed.", "Eggs: trays collected, broken eggs and trays sold. The app works out what is left.", "Money: expenses and sales. Health: vaccines and reminders.", "History: every record by day, charts and reports.", "Menu (the three dots): feed records, accounts, documents, security, backup."]) +
    sec("Housing and space", ["A dry, airy house protected from rain, wind and predators.", "Deep litter (dry husks, shavings or grass) kept dry. About 3 to 4 birds per square metre. Other systems need their own spacing.", "One nest for every 4 to 5 hens, in a quiet, darker corner with clean bedding.", "Enough feeders and drinkers so all birds eat at once. About 10 cm of feeder space per bird is a common guide."]) +
    sec("Chicks and brooding (0 to 6 weeks)", ["Get the brooder clean, dry and warm before the chicks arrive.", "About 32 to 35 °C in week 1, then 2 to 3 °C lower each week until about 21 °C.", "Chicks huddled under the heat are cold. Chicks spread out and panting are too hot.", "Clean water and chick starter feed from day one.", "Check every day for weak chicks and keep the litter dry."]) +
    sec("Growers (about 7 to 18 weeks)", ["Use grower feed and avoid overfeeding, because fat hens lay poorly.", "Weigh a sample of birds every week or two and compare with your breed guide.", "Give more space and let them get used to the nests before laying starts.", "Do not add extra light too early. It can bring laying on too soon with small eggs."]) +
    sec("Layers in production (18 weeks on)", ["Change to layer feed before the first eggs, as your supplier advises.", "Most hens start laying between 18 and 22 weeks and peak a few weeks later. Laying slowly drops after the first year.", "14 to 16 hours of light a day keeps them laying. Never shorten the day suddenly.", "Collect eggs 2 to 3 times a day."]) +
    sec("Feed and water", ["Clean water must always be there. Layers drink about twice as much as they eat by weight, and more in the heat. A day without water can cut laying for days.", "Store feed dry, off the floor, away from rats. Never feed mouldy feed.", "Change feed types slowly over 3 to 5 days.", "Record each feed in Feed records: type, kg, cost and notes."]) +
    sec("Health and vaccination", ["Common programmes cover Marek's disease, Newcastle disease, Gumboro and fowl pox, with boosters. Dates differ by area, so get your schedule from a vet or agro-vet.", "Add each vaccine in the Health tab with a next due date, and the app reminds you.", "Signs of sickness: dull or ruffled birds, coughing, watery or bloody droppings, swollen face, sudden fall in eggs or feed.", "Separate sick birds and call a vet quickly."]) +
    sec("Common problems", ["Laying drops: check water, feed, heat, light changes, stress, moulting and disease.", "Thin or soft shells: calcium, heat stress, age or disease.", "Egg eating: collect often and give darker, enough nests.", "Feather pecking: crowding, too much light or low protein.", "Many broken eggs: rough handling, thin shells or too few nests."]) +
    sec("Biosecurity", ["Limit visitors and use a footbath at the door.", "Use boots and tools that stay on the farm.", "Keep new birds apart for about 2 weeks.", "Clean and rest the house between flocks when you can.", "Burn or bury dead birds deep, and control rats and wild birds."]) +
    sec("Eggs: collecting, storing, selling", ["Collect often, and keep eggs cool and out of the sun.", "Wipe light dirt off with a dry cloth. Very dirty eggs are best used at home.", "Sell older eggs first. A tray holds 30 eggs.", "Record broken eggs and every sale so your report is right."]) +
    sec("Records that matter", ["Every day: eggs, broken eggs, deaths, feed.", "Whenever it happens: expenses, sales, vaccines.", "Every month: laying rate, feed per bird, profit and cost per tray in Accounts."]);
};
  
