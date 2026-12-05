function backup() {
  closeMenu();
  var b = new Blob([JSON.stringify(db)], { type: "application/json" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = "my-farm-backup-" + today() + ".json";
  a.click();
}
function restore(e) {
  closeMenu();
  var f = e.target.files[0];
  if (!f) return;
  if (!confirm("This replaces the records in this app with the backup. Continue?")) return;
  var r = new FileReader();
  r.onload = function () {
    try {
      var d = JSON.parse(r.result);
      if (!d.r) throw 0;
      localStorage.setItem(KEY, JSON.stringify(d));
      db = load(); render(); alert("Backup restored.");
    } catch (x) { alert("That file is not a My farm backup."); }
  };
  r.readAsText(f);
  e.target.value = "";
}
function wipe() {
  closeMenu();
  if (confirm("Delete ALL records in this app?") && confirm("Really delete everything? This cannot be undone.")) {
    db = { r: [], s: db.s }; save(); render();
  }
}
function installApp() {
  closeMenu();
  if (window.matchMedia && matchMedia("(display-mode: standalone)").matches) { alert("This app is already installed."); return; }
  if (dp) { dp.prompt(); dp = null; return; }
  alert("In Chrome, tap the three dots at the top right, then Install app (or Add to Home screen).");
}
function toggleMenu() { var m = $("menu"); m.style.display = m.style.display === "block" ? "none" : "block"; }
function closeMenu() { $("menu").style.display = "none"; }

var TABS = [["home", "🏠", "Home"], ["flock", "🐔", "Flock"], ["eggs", "🥚", "Eggs"], ["money", "💰", "Money"], ["health", "💉", "Health"], ["history", "📒", "History"]];
function go(t) { tab = t; closeMenu(); render(); window.scrollTo(0, 0); }
function render() {
  $("hd").textContent = db.s.name;
  document.title = db.s.name;
  $("view").innerHTML = views[tab]();
  $("nav").innerHTML = TABS.map(function (t) {
    return '<button class="' + (t[0] === tab ? "on" : "") + '" onclick="go(\'' + t[0] + '\')"><span>' + t[1] + "</span>" + t[2] + "</button>";
  }).join("");
  if (tab === "eggs") pv();
  if (tab === "flock") fv();
}

/* ---- version 3 additions ---- */
var hv = "days", cp = 14, rp = "month";
function amt(x) { return x.amt; }
function openHist(v) { hv = v; go("history"); }
function saveStart() {
  var n = num("sb");
  if (n <= 0) { alert("Enter how many birds you have."); return; }
  add({ t: "stock", d: today(), n: n, note: "Starting flock" });
}

views.home = function () {
  var td = today(), mo = td.slice(0, 7), b = birdsOn(td), T = TR();
  var hasBirds = db.r.some(function (x) { return x.t === "stock"; });
  var er = ofType("egg").filter(function (x) { return x.d === td; })[0];
  var fr = ofType("feed").filter(function (x) { return x.d === td; })[0];
  var eg = er ? er.n : 0, rate = b > 0 ? eg / b * 100 : 0;
  var inc = sum(ofType("sale").filter(function (x) { return x.d.slice(0, 7) === mo; }), amt);
  var exp = sum(ofType("cost").filter(function (x) { return x.d.slice(0, 7) === mo; }), amt);
  var soon = plus(td, 7);
  var due = ofType("health").filter(function (x) { return x.next && x.next <= soon; })
    .sort(function (a, c) { return a.next < c.next ? -1 : 1; });
  var h = "";
  if (!hasBirds) {
    h += '<div class="setup"><b>Start here</b><br>How many birds do you have now?' +
      '<input type="number" id="sb" inputmode="numeric" min="1" placeholder="e.g. 100">' +
      '<button class="btn" onclick="saveStart()">Save number of birds</button></div>';
  }
  h += "<h2>Today</h2>" + '<p class="big">' + rate.toFixed(1) + "<small>% laying rate</small></p>";
  h += '<div class="bar"><i style="width:' + Math.min(rate, 100) + '%"></i></div>';
  h += row("Birds now", b) + row("Eggs collected today", er ? trays(eg) : "none yet");
  if (er) h += row("Left after sale", trays(eg - (er.bad || 0) - (er.sold || 0) * T));
  h += row("Feed today", fr ? fr.kg + " kg" + (b > 0 ? " (" + Math.round(fr.kg * 1000 / b) + " g per bird)" : "") : "none yet");
  if (hasBirds) h += '<button class="btn alt" onclick="go(\'flock\')">Add or remove birds</button>';
  if (due.length) {
    h += "<h3>Health reminders</h3>";
    due.forEach(function (x) {
      h += '<div class="warn"><span><b>' + esc(x.what) + "</b><br>" + (x.next < td ? "Overdue since " : "Due ") + x.next +
        "</span><button onclick=\"done('" + x.id + "')\">Done</button></div>";
    });
  }
  h += "<h3>This month</h3>" + row("Money earned", money(inc), "pos") + row("Money spent", money(exp), "neg");
  h += row("Profit", money(inc - exp), inc - exp >= 0 ? "pos" : "neg");
  h += '<button class="btn alt" onclick="openHist(\'charts\')">See charts</button>';
  h += '<button class="btn alt" onclick="openHist(\'report\')">Make a report</button>';
  return h;
};

views.flock = function () {
  var h = views.birds() + "<h3>Daily feed</h3>";
  h += '<div class="two"><div>' + dateField("fdd") + '</div><div><label>Feed given (kg)</label><input type="number" step="any" id="fkg" inputmode="decimal" min="0" oninput="fv()"></div></div>';
  h += '<label>Cost (optional, adds to Money)</label><input type="number" id="fc" inputmode="numeric" min="0">';
  h += '<div class="pv" id="fv"></div>';
  h += '<p class="note">One feed record per day. Saving again for the same day replaces it.</p>';
  h += '<button class="btn" onclick="saveFeed()">Save feed</button><h3>Feed history</h3>';
  return h + list(ofType("feed"), true);
};
function fv() {
  var d = $("fdd").value || today(), b = birdsOn(d), kg = num("fkg");
  $("fv").innerHTML = row("Birds on that day", b) + row("Feed per bird", b > 0 ? Math.round(kg * 1000 / b) + " g" : "-");
}
function saveFeed() {
  var d = $("fdd").value || today(), kg = num("fkg"), cost = num("fc");
  if (kg <= 0) { alert("Enter the feed given in kg."); return; }
  db.r = db.r.filter(function (x) { return !(x.t === "feed" && x.d === d) && !(x.t === "cost" && x.feed === d); });
  push({ t: "feed", d: d, kg: kg, cost: cost });
  if (cost > 0) push({ t: "cost", d: d, what: "Feed", amt: cost, feed: d });
  save(); render();
}

views.history = function () {
  var h = '<div class="pills">' + [["days", "Days"], ["charts", "Charts"], ["report", "Report"]].map(function (o) {
    return '<button class="' + (hv === o[0] ? "on" : "") + '" onclick="hv=\'' + o[0] + '\';render()">' + o[1] + "</button>";
  }).join("") + "</div>";
  return h + views[hv]();
};

function lastDays(n) { var a = [], i; for (i = n - 1; i >= 0; i--) a.push(plus(today(), -i)); return a; }
function bars(series, labels, colors, fmt) {
  var W = 320, H = 150, L = 6, B = 20, T = 16, n = labels.length, max = 0, i, j, s = "";
  series.forEach(function (a) { a.forEach(function (v) { if (v > max) max = v; }); });
  if (max <= 0) return '<p class="empty">No data in this period yet.</p>';
  var gw = (W - L) / n, bw = Math.max(2, gw * 0.8 / series.length);
  for (i = 0; i < n; i++) {
    for (j = 0; j < series.length; j++) {
      var h = (H - B - T) * series[j][i] / max;
      s += '<rect x="' + (L + i * gw + gw * 0.1 + j * bw).toFixed(1) + '" y="' + (H - B - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + colors[j] + '" rx="1"/>';
    }
    if (n <= 15 || i % 5 === 0) s += '<text x="' + (L + i * gw + gw / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="9" fill="#7a6a55">' + labels[i] + "</text>";
  }
  s += '<text x="' + L + '" y="10" font-size="10" fill="#7a6a55">highest: ' + fmt(max) + "</text>";
  return '<svg viewBox="0 0 ' + W + " " + H + '" style="width:100%;height:auto">' + s + "</svg>";
}
views.charts = function () {
  var ds = lastDays(cp), lab = ds.map(function (d) { return d.slice(8); });
  function by(t, f) { return ds.map(function (d) { return sum(db.r.filter(function (x) { return x.t === t && x.d === d; }), f); }); }
  var eggs = by("egg", function (x) { return x.n; });
  var rate = ds.map(function (d, i) { var b = birdsOn(d); return b > 0 ? eggs[i] / b * 100 : 0; });
  var earn = by("sale", amt), spend = by("cost", amt), kg = by("feed", function (x) { return x.kg; });
  var gpb = ds.map(function (d, i) { var b = birdsOn(d); return b > 0 ? kg[i] * 1000 / b : 0; });
  var te = sum(earn, function (v) { return v; }), ts = sum(spend, function (v) { return v; });
  var h = '<label>Period</label><select onchange="cp=Number(this.value);render()">';
  [7, 14, 30].forEach(function (n) { h += '<option value="' + n + '"' + (cp === n ? " selected" : "") + ">Last " + n + " days</option>"; });
  h += '</select><p class="note">Numbers under the bars are days of the month.</p>';
  h += "<h3>Eggs collected each day</h3>" + bars([eggs], lab, ["#f5b82e"], function (v) { return trays(v); });
  h += "<h3>Laying rate (%)</h3>" + bars([rate], lab, ["#b45309"], function (v) { return v.toFixed(0) + "%"; });
  h += '<h3>Money earned and spent</h3><p class="note" style="margin:0 0 6px"><span class="pos">&#9632; Earned</span> &nbsp; <span class="neg">&#9632; Spent</span></p>';
  h += bars([earn, spend], lab, ["#3f7d3a", "#b42318"], money) + row("Profit in this period", money(te - ts), te - ts >= 0 ? "pos" : "neg");
  h += "<h3>Feed per bird each day (grams)</h3>" + bars([gpb], lab, ["#8a6d3b"], function (v) { return Math.round(v) + " g"; });
  return h;
};

function repData() {
  var td = today(), T = TR();
  var f = rp === "month" ? td.slice(0, 8) + "01" : rp === "30" ? plus(td, -29) : "0000-00-00";
  var rec = db.r.filter(function (x) { return x.d >= f && x.d <= td; });
  function of(t) { return rec.filter(function (x) { return x.t === t; }); }
  function avg(a) { return a.length ? sum(a, function (v) { return v; }) / a.length : 0; }
  var E = of("egg"), F = of("feed"), S = of("sale"), C = of("cost"), L = of("loss");
  var eggs = sum(E, function (x) { return x.n; }), bad = sum(E, function (x) { return x.bad; }), sold = sum(E, function (x) { return x.sold; });
  var rates = [], gp = [], dayset = {};
  E.forEach(function (x) { var b = birdsOn(x.d); if (b > 0) rates.push(x.n / b * 100); });
  F.forEach(function (x) { var b = birdsOn(x.d); if (b > 0) gp.push(x.kg * 1000 / b); });
  rec.forEach(function (x) { if (x.t === "egg" || x.t === "sale" || x.t === "cost") dayset[x.d] = 1; });
  var days = Object.keys(dayset).sort().reverse().map(function (d) {
    var e = sum(E.filter(function (x) { return x.d === d; }), function (x) { return x.n; }), b = birdsOn(d);
    return { d: d, eggs: e, rate: b > 0 ? e / b * 100 : 0,
      earn: sum(S.filter(function (x) { return x.d === d; }), amt), spend: sum(C.filter(function (x) { return x.d === d; }), amt) };
  });
  return {
    label: rp === "month" ? "This month (" + f + " to " + td + ")" : rp === "30" ? "Last 30 days (" + f + " to " + td + ")" : "All records up to " + td,
    eggs: eggs, bad: bad, sold: sold, left: eggs - bad - sold * T, rate: avg(rates),
    kg: Math.round(sum(F, function (x) { return x.kg; }) * 10) / 10, gpb: avg(gp),
    earn: sum(S, amt), spend: sum(C, amt),
    added: sum(of("stock"), function (x) { return x.n; }), lost: sum(L, function (x) { return x.n; }),
    died: sum(L.filter(function (x) { return x.why === "Died"; }), function (x) { return x.n; }), days: days
  };
}
function reportRows(d) {
  return [["Birds now", birdsOn(today())], ["Birds added", d.added], ["Birds died", d.died], ["Birds sold or culled", d.lost - d.died],
    ["Eggs collected", trays(d.eggs)], ["Broken eggs", d.bad], ["Trays sold", d.sold], ["Eggs left unsold", trays(d.left)],
    ["Average laying rate", d.rate.toFixed(1) + "%"], ["Feed used", d.kg + " kg"], ["Feed per bird a day", Math.round(d.gpb) + " g"],
    ["Money earned", money(d.earn)], ["Money spent", money(d.spend)], ["Profit", money(d.earn - d.spend)]];
}
function reportText() {
  var d = repData(), t = [db.s.name + " report", d.label, ""];
  reportRows(d).forEach(function (r) { t.push(r[0] + ": " + r[1]); });
  t.push("", "Day by day:");
  d.days.slice(0, 60).forEach(function (x) {
    t.push(x.d + ": " + trays(x.eggs) + ", " + x.rate.toFixed(0) + "% laying, earned " + money(x.earn) + ", spent " + money(x.spend));
  });
  return t.join("\n");
}
views.report = function () {
  var d = repData();
  var h = '<label>Period</label><select onchange="rp=this.value;render()">';
  [["month", "This month"], ["30", "Last 30 days"], ["all", "All records"]].forEach(function (o) {
    h += '<option value="' + o[0] + '"' + (rp === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
  });
  h += '</select><div id="rep"><h2 style="margin-top:16px">' + esc(db.s.name) + " report</h2>";
  h += '<p class="note" style="margin:0 0 8px">' + esc(d.label) + "</p>";
  reportRows(d).forEach(function (r) { h += row(r[0], r[1]); });
  if (d.days.length) {
    h += '<h3>Day by day</h3><table class="t"><tr><th>Date</th><th>Eggs</th><th>Rate</th><th>Earned</th><th>Spent</th></tr>';
    d.days.slice(0, 60).forEach(function (x) {
      h += "<tr><td>" + x.d.slice(5) + "</td><td>" + trays(x.eggs) + "</td><td>" + x.rate.toFixed(0) + "%</td><td>" + Math.round(x.earn).toLocaleString() + "</td><td>" + Math.round(x.spend).toLocaleString() + "</td></tr>";
    });
    h += "</table>";
  }
  h += '</div><button class="btn" onclick="window.print()">Print or save as PDF</button>';
  h += '<button class="btn alt" onclick="shareRep()">Share report</button>';
  return h;
};
function shareRep() {
  var t = reportText();
  if (navigator.share) { navigator.share({ title: db.s.name + " report", text: t }).catch(function () {}); }
  else if (navigator.clipboard) { navigator.clipboard.writeText(t).then(function () { alert("Report copied. Paste it into WhatsApp or a message."); }); }
  else { alert(t); }
}

window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); dp = e; });
document.addEventListener("click", function (e) { if (!e.target.closest("#menu,#mb")) closeMenu(); });
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js"); } catch (e) {}
render();
                                                            
