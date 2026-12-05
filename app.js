var KEY = "myfarm.v1";
var tab = "home", hf = "all", histAll = false, dp = null;
var db = load();

function load() {
  var d = { r: [], s: {} };
  try { var s = localStorage.getItem(KEY); if (s) d = JSON.parse(s); } catch (e) {}
  d.r = d.r || [];
  d.s = d.s || {};
  d.s.cur = d.s.cur || "UGX";
  d.s.tray = d.s.tray || 30;
  d.s.name = d.s.name || "My farm";
  return d;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { alert("Could not save on this phone. Check your storage."); }
}
function $(id) { return document.getElementById(id); }
function p2(n) { return String(n).padStart(2, "0"); }
function ymd(d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
function today() { return ymd(new Date()); }
function plus(d, n) { var t = new Date(d + "T00:00:00"); t.setDate(t.getDate() + n); return ymd(t); }
function nice(d) { return new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }); }
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function num(id) { return Number($(id).value) || 0; }
function TR() { return db.s.tray || 30; }
function money(n) { return db.s.cur + " " + Math.round(n).toLocaleString(); }
function trays(n) {
  n = Math.round(n);
  if (n < 0) return "-" + trays(-n);
  var T = TR(), t = Math.floor(n / T), e = n - t * T, a = [];
  if (t > 0 || e === 0) a.push(t + (t === 1 ? " tray" : " trays"));
  if (e > 0) a.push(e + (e === 1 ? " egg" : " eggs"));
  return a.join(" and ");
}
function sum(a, f) { return a.reduce(function (t, x) { return t + (f(x) || 0); }, 0); }
function ofType(t) {
  return db.r.filter(function (x) { return x.t === t; })
    .sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
}
function birdsOn(d) {
  var n = 0;
  db.r.forEach(function (x) {
    if (x.d <= d) { if (x.t === "stock") n += x.n; if (x.t === "loss") n -= x.n; }
  });
  return n;
}
function push(rec) { rec.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); db.r.push(rec); }
function add(rec) { push(rec); save(); render(); }
function del(id) {
  if (!confirm("Delete this record?")) return;
  var rec = db.r.filter(function (x) { return x.id === id; })[0];
  db.r = db.r.filter(function (x) {
    return x.id !== id && !(rec && rec.t === "egg" && x.t === "sale" && x.egg === rec.d) && !(rec && rec.t === "feed" && x.t === "cost" && x.feed === rec.d);
  });
  save(); render();
}
function done(id) {
  db.r.forEach(function (x) { if (x.id === id) x.next = ""; });
  save(); render();
}
function row(a, b, cls) { return '<div class="r"><span>' + a + '</span><b class="' + (cls || "") + '">' + b + "</b></div>"; }
function item(title, sub, id) {
  return "<li><div><b>" + title + '</b><span class="m">' + sub + '</span></div><button class="x" onclick="del(\'' + id + '\')">&times;</button></li>';
}
function dateField(id) { return '<label>Date</label><input type="date" id="' + id + '" value="' + today() + '">'; }

function desc(x) {
  if (x.t === "egg") {
    var a = x.n - (x.bad || 0), s = (x.sold || 0) * TR(), b = birdsOn(x.d);
    return ["Collected " + trays(x.n),
      "Broken eggs: " + (x.bad || 0) + "<br>After broken eggs: " + trays(a) +
      "<br>Sold: " + trays(s) + (x.price ? " at " + money(x.price) + " a tray" : "") +
      "<br>Left after sale: " + trays(a - s) + (b > 0 ? "<br>Laying rate: " + (x.n / b * 100).toFixed(1) + "%" : "")];
  }
  if (x.t === "feed") { var bb = birdsOn(x.d); return ["Feed: " + x.kg + " kg", (bb > 0 ? Math.round(x.kg * 1000 / bb) + " g per bird" : "no birds recorded") + (x.cost ? "<br>Cost: " + money(x.cost) : "")]; }
  if (x.t === "stock") return ["+" + x.n + " birds added", esc(x.note)];
  if (x.t === "loss") return ["-" + x.n + " birds " + x.why.toLowerCase(), esc(x.note)];
  if (x.t === "cost") return ['<span class="neg">-' + money(x.amt) + "</span> " + esc(x.what), ""];
  if (x.t === "sale") return ['<span class="pos">+' + money(x.amt) + "</span> " + esc(x.what), x.q + " x " + money(x.p)];
  return [esc(x.what), (x.next ? "Next due " + x.next : "") + (x.note ? (x.next ? "<br>" : "") + esc(x.note) : "")];
}
function line(x, withDate) {
  var d = desc(x);
  return item(d[0], (withDate ? x.d + (d[1] ? "<br>" : "") : "") + d[1], x.id);
}
function list(arr, withDate) {
  return arr.length ? "<ul>" + arr.slice(0, 20).map(function (x) { return line(x, withDate); }).join("") + "</ul>" : '<p class="empty">Nothing recorded yet.</p>';
}

var GROUPS = { eggs: ["egg"], flock: ["stock", "loss", "feed"], money: ["cost", "sale"], health: ["health"] };

var views = {
  birds: function () {
    var h = "<h2>Flock</h2>" + row("Birds now", birdsOn(today()));
    h += '<label>What happened?</label><select id="fk"><option value="stock">Birds added</option><option>Died</option><option>Sold</option><option>Culled</option></select>';
    h += '<div class="two"><div><label>How many</label><input type="number" id="fn" inputmode="numeric" min="1"></div><div>' + dateField("fd") + "</div></div>";
    h += '<label>Note (optional)</label><input type="text" id="fx" placeholder="e.g. bought from supplier">';
    h += '<button class="btn" onclick="saveFlock()">Save</button><h3>Recent</h3>';
    return h + list(db.r.filter(function (x) { return x.t === "stock" || x.t === "loss"; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; }), true);
  },
  eggs: function () {
    var h = "<h2>Eggs</h2>" + row("Birds now", birdsOn(today())) + dateField("ed");
    h += '<div class="two"><div><label>Trays collected</label><input type="number" id="et" inputmode="numeric" min="0" oninput="pv()"></div>';
    h += '<div><label>Extra loose eggs</label><input type="number" id="ex" inputmode="numeric" min="0" oninput="pv()"></div></div>';
    h += '<div class="two"><div><label>Broken eggs</label><input type="number" id="eb" inputmode="numeric" min="0" oninput="pv()"></div>';
    h += '<div><label>Trays sold</label><input type="number" id="es" inputmode="numeric" min="0" oninput="pv()"></div></div>';
    h += '<label>Price per tray (optional, adds to Money)</label><input type="number" id="ep" inputmode="numeric" min="0">';
    h += '<div class="pv" id="pv"></div>';
    h += '<p class="note">One record per day. Saving again for the same day replaces it. A tray is ' + TR() + " eggs.</p>";
    h += '<button class="btn" onclick="saveEggs()">Save eggs</button><h3>Recent</h3>';
    return h + list(ofType("egg"), true);
  },
  money: function () {
    var c = db.s.cur;
    var h = '<h2>Money</h2><h3 style="margin-top:6px;border:0;padding:0">Add an expense</h3>';
    h += '<label>What for</label><select id="cw"><option>Feed</option><option>Medicine and vaccines</option><option>Chicks or birds</option><option>Labour</option><option>Water and power</option><option>Other</option></select>';
    h += '<div class="two"><div><label>Amount (' + esc(c) + ')</label><input type="number" id="ca" inputmode="numeric" min="0"></div><div>' + dateField("cd") + "</div></div>";
    h += '<button class="btn" onclick="saveCost()">Save expense</button><h3>Add a sale</h3>';
    h += '<label>What was sold</label><select id="sw"><option>Eggs (trays)</option><option>Birds</option><option>Manure or other</option></select>';
    h += '<div class="two"><div><label>Quantity</label><input type="number" id="sq" inputmode="numeric" min="0"></div><div><label>Price each (' + esc(c) + ')</label><input type="number" id="sp" inputmode="numeric" min="0"></div></div>';
    h += dateField("sd") + '<button class="btn" onclick="saveSale()">Save sale</button><h3>Recent</h3>';
    return h + list(db.r.filter(function (x) { return x.t === "cost" || x.t === "sale"; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; }), true);
  },
  health: function () {
    var h = "<h2>Health</h2>";
    h += '<label>Vaccine or treatment</label><input type="text" id="hw" placeholder="e.g. Newcastle vaccine">';
    h += '<div class="two"><div>' + dateField("hd") + '</div><div><label>Next due (optional)</label><input type="date" id="hn"></div></div>';
    h += '<label>Note (optional)</label><input type="text" id="hx" placeholder="e.g. whole flock, 2 vials">';
    h += '<button class="btn" onclick="saveHealth()">Save</button><h3>Recent</h3>';
    return h + list(ofType("health"), true);
  },
  days: function () {
    var all = db.r.filter(function (x) { return hf === "all" || GROUPS[hf].indexOf(x.t) > -1; });
    var days = {};
    all.forEach(function (x) { (days[x.d] = days[x.d] || []).push(x); });
    var keys = Object.keys(days).sort().reverse(), shown = histAll ? keys : keys.slice(0, 30);
    var h = "<h2>History</h2>" + '<label>Show</label><select onchange="hf=this.value;render()">';
    [["all", "Everything"], ["eggs", "Eggs"], ["flock", "Flock"], ["money", "Money"], ["health", "Health"]].forEach(function (o) {
      h += '<option value="' + o[0] + '"' + (hf === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
    });
    h += "</select>";
    if (!keys.length) return h + '<p class="empty">No records yet. Everything you save appears here, day by day.</p>';
    shown.forEach(function (k) {
      var recs = days[k];
      var eg = sum(recs.filter(function (x) { return x.t === "egg"; }), function (x) { return x.n; });
      var inc = sum(recs.filter(function (x) { return x.t === "sale"; }), function (x) { return x.amt; });
      var exp = sum(recs.filter(function (x) { return x.t === "cost"; }), function (x) { return x.amt; });
      h += '<div class="day">' + nice(k) + "</div>";
      if (eg) h += row("Eggs collected", trays(eg));
      if (inc) h += row("Earned", money(inc), "pos");
      if (exp) h += row("Spent", money(exp), "neg");
      h += "<ul>" + recs.map(function (x) { return line(x, false); }).join("") + "</ul>";
    });
    if (!histAll && keys.length > 30) h += '<button class="btn alt" onclick="histAll=true;render()">Show older days</button>';
    return h;
  },
  settings: function () {
    var s = db.s;
    var h = "<h2>Settings</h2>";
    h += '<label>Farm name</label><input type="text" id="sn" value="' + esc(s.name) + '">';
    h += '<div class="two"><div><label>Currency</label><input type="text" id="sc" value="' + esc(s.cur) + '"></div>';
    h += '<div><label>Eggs in one tray</label><input type="number" id="st" inputmode="numeric" min="1" value="' + s.tray + '"></div></div>';
    h += '<button class="btn" onclick="saveSettings()">Save settings</button>';
    h += "<h3>Your data</h3>";
    h += '<p class="note" style="margin-top:0">' + db.r.length + " records saved in this app.</p>";
    h += '<button class="btn alt" onclick="backup()">Save backup file</button>';
    h += '<button class="btn alt" onclick="$(\'rf\').click()">Restore from backup</button>';
    return h;
  },
  help: function () {
    return "<h2>Help</h2>" +
      "<h3 style=\"margin-top:6px;border:0;padding:0\">Install as an app</h3>" +
      '<p class="note">Open the menu (the three dots) and tap Install app. Or in Chrome tap the three dots, then Install app or Add to Home screen. It then opens full screen with its own icon.</p>' +
      "<h3>Where your records are kept</h3>" +
      '<p class="note">Every record is saved inside this app on this phone, and nothing is sent anywhere. Clearing Chrome data or uninstalling the app can erase it, so use Save backup file now and then and keep the file safe.</p>' +
      "<h3>Eggs and trays</h3>" +
      '<p class="note">Trays are shown as, for example, 3 trays and 5 eggs. After broken eggs and after sales are worked out for you. Change the eggs in one tray under Settings.</p>';
  }
};

function pv() {
  var T = TR(), total = num("et") * T + num("ex"), after = total - num("eb"), sold = num("es") * T;
  $("pv").innerHTML = row("Collected", trays(total)) + row("After broken eggs", trays(after)) +
    row("Sold", trays(sold)) + row("Left after sale", trays(after - sold), after - sold < 0 ? "neg" : "");
}
function saveFlock() {
  var n = num("fn"), d = $("fd").value || today(), k = $("fk").value;
  if (n <= 0) { alert("Enter how many birds."); return; }
  if (k === "stock") { add({ t: "stock", d: d, n: n, note: $("fx").value }); return; }
  if (n > birdsOn(d)) { alert("That is more than the birds you have (" + birdsOn(d) + ")."); return; }
  add({ t: "loss", d: d, n: n, why: k, note: $("fx").value });
}
function saveEggs() {
  var T = TR(), d = $("ed").value || today(), total = num("et") * T + num("ex"), bad = num("eb"), sold = num("es"), price = num("ep");
  if (total <= 0) { alert("Enter the trays collected."); return; }
  if (bad > total) { alert("Broken eggs cannot be more than the eggs collected."); return; }
  if (sold * T > total - bad && !confirm("You sold more than the eggs left after broken eggs. Save anyway?")) return;
  if (birdsOn(d) <= 0 && !confirm("No birds are recorded yet, so the laying rate cannot be worked out. Save anyway?")) return;
  db.r = db.r.filter(function (x) { return !(x.t === "egg" && x.d === d) && !(x.t === "sale" && x.egg === d); });
  push({ t: "egg", d: d, n: total, bad: bad, sold: sold, price: price });
  if (sold > 0 && price > 0) push({ t: "sale", d: d, what: "Eggs (trays)", q: sold, p: price, amt: sold * price, egg: d });
  save(); render();
}
function saveCost() {
  var a = num("ca");
  if (a <= 0) { alert("Enter the amount."); return; }
  add({ t: "cost", d: $("cd").value || today(), what: $("cw").value, amt: a });
}
function saveSale() {
  var q = num("sq"), pr = num("sp");
  if (q <= 0 || pr <= 0) { alert("Enter the quantity and the price each."); return; }
  add({ t: "sale", d: $("sd").value || today(), what: $("sw").value, q: q, p: pr, amt: q * pr });
}
function saveHealth() {
  var w = $("hw").value.trim();
  if (!w) { alert("Enter the vaccine or treatment."); return; }
  add({ t: "health", d: $("hd").value || today(), what: w, next: $("hn").value, note: $("hx").value });
}
function saveSettings() {
  db.s.name = $("sn").value.trim() || "My farm";
  db.s.cur = $("sc").value.trim() || "UGX";
  db.s.tray = Math.max(1, Math.round(num("st")) || 30);
  save(); go("home");
}
