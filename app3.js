/* ---- version 4: password lock, encryption and core upgrades ---- */
var K = null, locked = false, chain = Promise.resolve(), lockT = 0;
var plainSave = save, _desc = desc, _render = render, _restore = restore, _home = views.home, _flock = views.flock, _push = push;

function secOn() { return !!localStorage.getItem("myfarm.sec"); }
function b64(buf) { var a = new Uint8Array(buf), s = "", i; for (i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
function unb64(s) { var b = atob(s), a = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
function norm(d) { d = d || {}; d.r = d.r || []; d.s = d.s || {}; d.s.cur = d.s.cur || "UGX"; d.s.tray = d.s.tray || 30; d.s.name = d.s.name || "My farm"; return d; }
function deriveKey(pw, salt) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]).then(function (m) {
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: 120000, hash: "SHA-256" }, m, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  });
}
function encText(key, text) {
  var iv = crypto.getRandomValues(new Uint8Array(12));
  return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(text)).then(function (ct) { return "ENC1:" + b64(iv) + ":" + b64(ct); });
}
function decText(key, s) {
  var p = String(s || "").split(":");
  if (p[0] !== "ENC1" || p.length !== 3) return Promise.reject(new Error("bad"));
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(p[1]) }, key, unb64(p[2])).then(function (b) { return new TextDecoder().decode(b); });
}
function idb() {
  return new Promise(function (res, rej) {
    var r = indexedDB.open("myfarm-sec", 1);
    r.onupgradeneeded = function () { r.result.createObjectStore("k"); };
    r.onsuccess = function () { res(r.result); };
    r.onerror = function () { rej(r.error); };
  });
}
function idbPut(k) {
  return idb().then(function (d) {
    return new Promise(function (res, rej) { var t = d.transaction("k", "readwrite"); t.objectStore("k").put(k, "K"); t.oncomplete = res; t.onerror = function () { rej(t.error); }; });
  });
}
function idbGet() {
  return idb().then(function (d) {
    return new Promise(function (res, rej) { var q = d.transaction("k").objectStore("k").get("K"); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; });
  });
}
function idbDel() { return idb().then(function (d) { d.transaction("k", "readwrite").objectStore("k").delete("K"); }).catch(function () {}); }

/* saving: encrypted when a password is on */
save = function () {
  if (!secOn()) { plainSave(); return; }
  if (locked || !K) return;
  var snap = JSON.stringify(db), k = K;
  chain = chain.then(function () { return encText(k, snap); })
    .then(function (s) { localStorage.setItem(KEY, s); })
    .catch(function () { alert("Could not save safely. Please try again."); });
};
push = function (rec) { rec.ts = Date.now(); _push(rec); };
restore = function (e) { _restore(e); setTimeout(function () { if (secOn() && K && !locked) save(); }, 1500); };
del = function (id) {
  if (!confirm("Delete this record?")) return;
  var rec = db.r.filter(function (x) { return x.id === id; })[0];
  db.r = db.r.filter(function (x) {
    if (x.id === id) return false;
    if (rec && rec.t === "egg" && x.t === "sale" && x.egg === rec.d) return false;
    if (rec && rec.t === "feed" && x.t === "cost" && (x.fid === id || x.feed === rec.d)) return false;
    return true;
  });
  save(); render();
};
saveFeed = function () {
  var d = $("fdd").value || today(), kg = num("fkg"), cost = num("fc");
  if (kg <= 0) { alert("Enter the feed given in kg."); return; }
  var rec = { t: "feed", d: d, kg: kg, cost: cost, type: "Not stated", note: "" };
  push(rec);
  if (cost > 0) push({ t: "cost", d: d, what: "Feed", amt: cost, fid: rec.id });
  save(); render();
};
desc = function (x) {
  if (x.t === "feed") {
    var b = birdsOn(x.d);
    return ["Feed: " + (x.type && x.type !== "Not stated" ? esc(x.type) + ", " : "") + x.kg + " kg",
      (b > 0 ? Math.round(x.kg * 1000 / b) + " g per bird" : "no birds recorded") + (x.cost ? "<br>Cost: " + money(x.cost) : "") + (x.note ? "<br>Note: " + esc(x.note) : "")];
  }
  return _desc(x);
};
views.home = function () {
  var td = today(), b = birdsOn(td);
  var kg = Math.round(sum(db.r.filter(function (x) { return x.t === "feed" && x.d === td; }), function (x) { return x.kg; }) * 100) / 100;
  var v = kg ? kg + " kg" + (b > 0 ? " (" + Math.round(kg * 1000 / b) + " g per bird)" : "") : "none yet";
  return _home().replace(/(Feed today<\/span><b class="[^"]*">)[^<]*(<\/b>)/, "$1" + v + "$2");
};
views.flock = function () {
  return _flock().replace("One feed record per day. Saving again for the same day replaces it.", "Each save adds a feed record. For feed types and notes, use Feed records in the menu.");
};
render = function () {
  _render();
  if (tab === "feedrec" && window.feedLive) feedLive();
  if (tab === "money" && !$("sv")) {
    var b = document.querySelector('button[onclick="saveSale()"]');
    if (b) {
      var d = document.createElement("div"); d.id = "sv"; d.className = "pv"; b.parentNode.insertBefore(d, b);
      var f = function () { d.innerHTML = row("Sale total", money(num("sq") * num("sp"))); };
      $("sq").oninput = f; $("sp").oninput = f; f();
    }
  }
};

/* lock screen */
function showLock(msg) {
  var o = document.getElementById("lock");
  if (!o) { o = document.createElement("div"); o.id = "lock"; document.body.appendChild(o); }
  var bio = !!localStorage.getItem("myfarm.bio") && !!window.PublicKeyCredential;
  o.innerHTML = '<div class="lk"><h2>Farm records locked</h2><p class="note">Enter the owner password.</p>' +
    '<input type="password" id="lpw" placeholder="Password" onkeydown="if(event.key===\'Enter\')unlockPw()">' +
    '<button class="btn" onclick="unlockPw()">Unlock</button>' +
    (bio ? '<button class="btn alt" onclick="unlockBio()">Use fingerprint or face</button>' : "") +
    '<p id="lerr" class="neg" style="min-height:22px">' + (msg || "") + '</p>' +
    '<button class="x" style="font-size:14px;text-decoration:underline" onclick="forgot()">Forgot password?</button></div>';
}
function finishUnlock(text) {
  db = norm(JSON.parse(text)); locked = false;
  var o = document.getElementById("lock"); if (o) o.parentNode.removeChild(o);
  tab = "home"; hv = "days"; render();
}
function unlockPw() {
  var pw = $("lpw").value, meta = JSON.parse(localStorage.getItem("myfarm.sec"));
  $("lerr").textContent = "Checking...";
  deriveKey(pw, unb64(meta.salt)).then(function (k) {
    var stored = localStorage.getItem(KEY);
    if (!stored) { K = k; finishUnlock("{}"); return; }
    return decText(k, stored).then(function (t) { K = k; finishUnlock(t); });
  }).catch(function () { $("lerr").textContent = "Wrong password. Try again."; });
}
function unlockBio() {
  var id = localStorage.getItem("myfarm.bio");
  navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: "public-key", id: unb64(id) }], userVerification: "required", timeout: 60000 } })
    .then(function () { return idbGet(); })
    .then(function (k) { if (!k) throw new Error("nokey"); return decText(k, localStorage.getItem(KEY)).then(function (t) { K = k; finishUnlock(t); }); })
    .catch(function () { $("lerr").textContent = "Fingerprint or face did not work. Use your password."; });
}
function forgot() {
  if (!confirm("If the password is forgotten, the only way in is to erase ALL records in this app. A backup file (if you saved one) can bring them back. Erase everything now?")) return;
  if (!confirm("Really erase everything? This cannot be undone.")) return;
  localStorage.removeItem("myfarm.sec"); localStorage.removeItem("myfarm.bio"); localStorage.removeItem(KEY);
  idbDel(); K = null; locked = false; db = norm({});
  var o = document.getElementById("lock"); if (o) o.parentNode.removeChild(o);
  tab = "security"; render();
}
function lockNow() {
  closeMenu();
  if (!secOn()) { alert("Set a password first: Menu, then Security."); return; }
  K = null; locked = true; db = norm({}); showLock("");
}

/* security page actions */
function verifyPw(pw) {
  var m = JSON.parse(localStorage.getItem("myfarm.sec"));
  return deriveKey(pw, unb64(m.salt)).then(function (k) { return decText(k, localStorage.getItem(KEY)).then(function () { return k; }); });
}
function applyPw(p1, p2) {
  if (p1.length < 4) { alert("Use at least 4 characters. 8 or more is much safer."); return; }
  if (p1 !== p2) { alert("The two passwords do not match."); return; }
  if (!confirm("There is NO way to recover this password. If you forget it you must erase all records (a backup file can restore them). Continue?")) return;
  var salt = crypto.getRandomValues(new Uint8Array(16));
  deriveKey(p1, salt).then(function (k) {
    return encText(k, JSON.stringify(db)).then(function (s) {
      K = k; localStorage.setItem(KEY, s); localStorage.setItem("myfarm.sec", JSON.stringify({ salt: b64(salt) }));
      if (localStorage.getItem("myfarm.bio")) idbPut(k).catch(function () {});
      alert("Done. Your records are now encrypted with your password."); render();
    });
  }).catch(function () { alert("Something went wrong. Nothing was changed."); });
}
function setPw() { applyPw($("pw1").value, $("pw2").value); }
function changePw() {
  var p0 = $("pw0").value;
  verifyPw(p0).then(function () { applyPw($("pw1").value, $("pw2").value); }).catch(function () { alert("The current password is wrong."); });
}
function offPw() {
  verifyPw($("pw0").value).then(function () {
    localStorage.removeItem("myfarm.sec"); localStorage.removeItem("myfarm.bio"); idbDel(); K = null; plainSave();
    alert("Password turned off. Your records are no longer encrypted."); render();
  }).catch(function () { alert("The current password is wrong."); });
}
function bioOn() {
  if (!secOn() || !K) { alert("Set a password first."); return; }
  if (!window.PublicKeyCredential || !navigator.credentials) { alert("This phone or browser does not support fingerprint or face unlock for web apps. Use your password."); return; }
  navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: "My farm" },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "owner", displayName: "Farm owner" },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" }, timeout: 60000 } })
    .then(function (c) { return idbPut(K).then(function () { localStorage.setItem("myfarm.bio", b64(c.rawId)); alert("Fingerprint or face unlock is on."); render(); }); })
    .catch(function (e) { alert("Could not turn it on: " + (e && e.message ? e.message : "cancelled")); });
}
function bioOff() { localStorage.removeItem("myfarm.bio"); idbDel(); alert("Fingerprint or face unlock is off."); render(); }

views.security = function () {
  var on = secOn(), bio = !!localStorage.getItem("myfarm.bio");
  var h = "<h2>Security</h2>" + row("Owner password", on ? "On" : "Off", on ? "pos" : "neg") + row("Fingerprint or face", bio ? "On" : "Off");
  h += '<p class="note">With a password on, your records are encrypted on this phone and the app asks for the password when you open it, so only you can see profits and money.</p>';
  if (!on) {
    h += "<h3>Set a password</h3>" + '<label>New password</label><input type="password" id="pw1"><label>Type it again</label><input type="password" id="pw2">';
    h += '<button class="btn" onclick="setPw()">Turn on password</button>';
  } else {
    h += "<h3>Change password</h3>" + '<label>Current password</label><input type="password" id="pw0"><label>New password</label><input type="password" id="pw1"><label>Type the new one again</label><input type="password" id="pw2">';
    h += '<button class="btn" onclick="changePw()">Change password</button><button class="btn alt" onclick="offPw()">Turn password off (needs current password)</button>';
    h += "<h3>Fingerprint or face</h3>" + '<p class="note" style="margin-top:0">Uses whatever your phone has. The app never sees your fingerprint or face. Your phone only says yes or no.</p>';
    h += bio ? '<button class="btn alt" onclick="bioOff()">Turn off fingerprint or face</button>' : '<button class="btn" onclick="bioOn()">Turn on fingerprint or face</button>';
    h += '<button class="btn alt" onclick="lockNow()">Lock now</button>';
  }
  h += "<h3>Please remember</h3>" + '<p class="note" style="margin-top:0">There is no way to recover a forgotten password. A longer password (8 or more characters) protects far better than a 4 digit PIN. The app locks itself after 2 minutes away. Backup files are not encrypted, so keep them private.</p>';
  return h;
};

document.addEventListener("visibilitychange", function () {
  if (document.hidden) lockT = Date.now();
  else if (secOn() && !locked && lockT && Date.now() - lockT > 120000) lockNow();
});
if (secOn()) { locked = true; showLock(""); }
      
