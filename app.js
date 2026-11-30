function loadRecords() {
  var saved = localStorage.getItem("records");
  if (saved) {
    return JSON.parse(saved);
  }
  return {};
}

function showHistory() {
  var records = loadRecords();
  var dates = Object.keys(records).sort().reverse();
  var html = "";
  for (var i = 0; i < dates.length; i++) {
    var r = records[dates[i]];
    html += "<p><b>" + dates[i] + "</b><br>" +
      "Birds: " + r.left + " | Eggs: " + r.eggs +
      " | Rate: " + r.rate + "%</p>";
  }
  if (html === "") {
    html = "No records yet.";
  }
  document.getElementById("history").innerHTML = html;
}

function calculate() {
  var birds = Number(document.getElementById("birds").value);
  var deaths = Number(document.getElementById("deaths").value);
  var eggs = Number(document.getElementById("eggs").value);

  var left = birds - deaths;
  var rate = eggs / left * 100;
  var trays = Math.floor(eggs / 30);

  var d = new Date();
  var today = d.getFullYear() + "-" +
    String(d.getMonth() + 1).padStart(2, "0") + "-" +
    String(d.getDate()).padStart(2, "0");

  var records = loadRecords();
  records[today] = {
    left: left,
    deaths: deaths,
    eggs: eggs,
    rate: rate.toFixed(1)
  };
  localStorage.setItem("records", JSON.stringify(records));

  document.getElementById("result").innerHTML =
    "Birds left: " + left + "<br>" +
    "Laying rate: " + rate.toFixed(1) + "%<br>" +
    "Trays: " + trays;

  showHistory();
}

document.getElementById("calcBtn").onclick = calculate;
showHistory();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
