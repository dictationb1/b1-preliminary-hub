/* Core app: namespace, data loading, tab navigation, localStorage store, Home dashboard. */
(function () {
  "use strict";
  var B1 = (window.B1 = window.B1 || {});
  B1.data = {};

  /* ---------- tiny helpers ---------- */
  B1.$ = function (sel, root) { return (root || document).querySelector(sel); };
  B1.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  B1.el = function (tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  };
  B1.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  B1.today = function () {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };

  /* ---------- store (localStorage, one JSON blob per key) ---------- */
  B1.store = {
    get: function (k, dflt) {
      try { var v = localStorage.getItem("b1hub." + k); return v ? JSON.parse(v) : dflt; }
      catch (e) { return dflt; }
    },
    set: function (k, v) {
      try { localStorage.setItem("b1hub." + k, JSON.stringify(v)); } catch (e) { /* storage full/private mode */ }
    }
  };

  /* progress blob: scores, reading times, drafts, tallies — all exportable */
  B1.progress = B1.store.get("progress", { scores: [], readingTimes: [], tallies: { E1: 0, E2: 0, E3: 0, E4: 0, E5: 0, E6: 0 }, writingDraft: "", driveLinks: [] });
  if (!B1.progress.scores) B1.progress.scores = [];
  if (!B1.progress.readingTimes) B1.progress.readingTimes = [];
  if (!B1.progress.tallies) B1.progress.tallies = { E1: 0, E2: 0, E3: 0, E4: 0, E5: 0, E6: 0 };
  if (!B1.progress.driveLinks) B1.progress.driveLinks = [];
  B1.saveProgress = function () { B1.store.set("progress", B1.progress); };

  B1.addScore = function (test, paper, score, max) {
    B1.progress.scores.unshift({ date: B1.today(), test: test, paper: paper, score: score, max: max });
    if (B1.progress.scores.length > 60) B1.progress.scores.length = 60;
    B1.saveProgress();
    B1.renderHome();
  };

  B1.addReadingTime = function (test, minutes) {
    B1.progress.readingTimes.unshift({ date: B1.today(), test: test, minutes: Math.round(minutes * 10) / 10 });
    if (B1.progress.readingTimes.length > 40) B1.progress.readingTimes.length = 40;
    B1.saveProgress();
    B1.renderHome();
  };

  /* ---------- data export / import (Phone ⇄ PC sync) ---------- */
  B1.exportJSON = function () {
    var payload = {
      app: "b1-preliminary-hub", exported: new Date().toISOString(), version: 1,
      progress: B1.progress
    };
    var blob = new Blob([JSON.stringify(payload, null, 1)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "b1hub-backup-" + B1.today() + ".json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  };

  B1.importJSON = function (file, then) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var data = JSON.parse(r.result);
        if (data && data.progress) {
          B1.progress = data.progress;
          B1.saveProgress();
          B1.renderHome();
          if (B1.vault && B1.vault.renderDriveList) B1.vault.renderDriveList();
          alert("Import OK: " + (data.progress.scores ? data.progress.scores.length : 0) + " scores, " +
                (data.progress.driveLinks ? data.progress.driveLinks.length : 0) + " Drive links loaded.");
          if (then) then();
        } else { alert("This file is not a B1 Hub backup."); }
      } catch (e) { alert("Could not read this file: " + e.message); }
    };
    r.readAsText(file);
  };

  /* ---------- tab navigation ---------- */
  function activateTab(name) {
    B1.$$("nav.tabs button").forEach(function (b) { b.classList.toggle("active", b.dataset.tab === name); });
    B1.$$(".view").forEach(function (v) { v.classList.toggle("active", v.id === "view-" + name); });
    window.scrollTo({ top: 0 });
    B1.activeTab = name;
  }
  B1.go = activateTab;

  /* ---------- Home dashboard ---------- */
  function renderBlueprint() {
    var host = B1.$("#blueprintCards");
    if (!host || !B1.data.exam) return;
    host.innerHTML = "";
    B1.data.exam.papers.forEach(function (p) {
      var details = (p.detail || []).map(function (d) {
        return "<li><b>" + (d.part ? "Part " + d.part + " — " : "") + (d.time ? d.time + " — " : "") +
               B1.esc(d.task) + "</b> <span class='muted'>(" + B1.esc(d.type) + (d.qs ? " · " + d.qs + " Qs" : "") + ")</span></li>";
      }).join("");
      var card = B1.el("div", "card");
      card.style.margin = "10px 0";
      card.innerHTML =
        "<h2>" + iconFor(p.id) + " " + B1.esc(p.paper) + " — " + p.minutes + " minutes</h2>" +
        "<p class='muted'>" + B1.esc(p.note || "") + "</p>" +
        "<ul>" + details + "</ul>";
      host.appendChild(card);
    });
    function iconFor(id) {
      return { reading: "📖", writing: "✍️", listening: "🎧", speaking: "🗣️" }[id] || "📄";
    }
  }

  function renderSpeedTracker() {
    var list = B1.progress.readingTimes;
    var fill = B1.$("#speedFill"), sum = B1.$("#speedSummary"), body = B1.$("#speedHistoryBody");
    if (!fill) return;
    if (!list.length) {
      fill.style.width = "0%";
      sum.innerHTML = "No timed Reading sessions logged yet — start one in the Reading Lab.";
      body.innerHTML = "";
      return;
    }
    var best = Math.min.apply(null, list.map(function (r) { return r.minutes; }));
    // progress toward 45 from a 90-minute baseline
    var pct = Math.max(0, Math.min(100, (90 - best) / (90 - 45) * 100));
    fill.style.width = pct.toFixed(0) + "%";
    sum.innerHTML = "Latest: <b>" + fmtMin(list[0].minutes) + "</b> · Best so far: <b>" + fmtMin(best) +
      "</b> · Target: <b>45:00</b>. " + (best <= 45 ? "🎯 Target reached — keep it consistent!" :
      "Keep training: each checkpoint you hit on time shaves minutes off.");
    body.innerHTML = list.slice(0, 12).map(function (r) {
      var delta = r.minutes - 45;
      var cls = delta <= 0 ? "chip ok" : "chip warn";
      return "<tr><td>" + B1.esc(r.date) + "</td><td>" + B1.esc(r.test) + "</td><td>" + fmtMin(r.minutes) +
        "</td><td><span class='" + cls + "'>" + (delta <= 0 ? "−" : "+") + fmtMin(Math.abs(delta)).slice(0) + "</span></td></tr>";
    }).join("");
    function fmtMin(m) { return (m < 10 ? "0" : "") + Math.floor(m) + ":" + String(Math.round((m % 1) * 60)).padStart(2, "0"); }
  }

  function renderScores() {
    var list = B1.progress.scores;
    var body = B1.$("#scoreHistoryBody"), none = B1.$("#noScores");
    if (!body) return;
    if (!list.length) { body.innerHTML = ""; if (none) none.classList.remove("hidden"); return; }
    if (none) none.classList.add("hidden");
    body.innerHTML = list.slice(0, 20).map(function (s) {
      return "<tr><td>" + B1.esc(s.date) + "</td><td>" + B1.esc(s.test) + "</td><td>" + B1.esc(s.paper) +
        "</td><td><b>" + s.score + "/" + s.max + "</b></td></tr>";
    }).join("");
  }

  function renderE6Home() {
    var host = B1.$("#e6SummaryHome");
    if (!host || !B1.data.exam) return;
    host.innerHTML = B1.data.exam.e6matrix.map(function (e) {
      return "<li><b>" + e.code + " — " + B1.esc(e.title) + "</b><br><span class='muted tiny'>" +
        B1.esc(e.examples[0].bad) + " → " + B1.esc(e.examples[0].good) + "</span></li>";
    }).join("");
    host = host.parentElement.querySelector("ul") || host;
    var t = B1.progress.tallies;
    var total = t.E1 + t.E2 + t.E3 + t.E4 + t.E5 + t.E6;
    if (total > 0) {
      var p = document.createElement("p");
      p.className = "tiny muted";
      p.innerHTML = "Self-tally so far: <b>" + total + "</b> logged errors (E1:" + t.E1 + " E2:" + t.E2 + " E3:" + t.E3 +
        " E4:" + t.E4 + " E5:" + t.E5 + " E6:" + t.E6 + ") — keep counting in the Speaking tab.";
      host.appendChild(p);
    }
  }

  B1.renderHome = function () {
    renderBlueprint();
    renderSpeedTracker();
    renderScores();
    renderE6Home();
  };

  /* ---------- boot ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    // tabs
    B1.$$("nav.tabs button").forEach(function (b) {
      b.addEventListener("click", function () { activateTab(b.dataset.tab); });
    });
    B1.$$("[data-goto]").forEach(function (b) {
      b.addEventListener("click", function () { activateTab(b.dataset.goto); });
    });

    // export / import / clear
    var be = B1.$("#btnExportProgress");
    if (be) be.addEventListener("click", B1.exportJSON);
    var bi = B1.$("#fileImportProgress");
    if (bi) bi.addEventListener("change", function () { if (bi.files[0]) B1.importJSON(bi.files[0]); });
    var bc = B1.$("#btnClearProgress");
    if (bc) bc.addEventListener("click", function () {
      if (confirm("Delete all scores, reading times, drafts and Drive links on this device?")) {
        B1.progress = { scores: [], readingTimes: [], tallies: { E1: 0, E2: 0, E3: 0, E4: 0, E5: 0, E6: 0 }, writingDraft: "", driveLinks: [] };
        B1.saveProgress();
        B1.renderHome();
        if (B1.vault && B1.vault.renderDriveList) B1.vault.renderDriveList();
      }
    });

    // load all data JSON
    var files = ["exam_data", "reading_mocks", "resources", "speaking_rounds"];
    var done = 0, failed = [];
    files.forEach(function (name) {
      fetch("./data/" + name + ".json").then(function (r) {
        if (!r.ok) throw new Error(name + " → HTTP " + r.status);
        return r.json();
      }).then(function (j) {
        B1.data[name === "exam_data" ? "exam" : name] = j;
      }).catch(function (e) {
        failed.push(e.message);
      }).finally(function () {
        done++;
        if (done === files.length) {
          if (failed.length) {
            var b = B1.el("div", "banner warn");
            b.innerHTML = "⚠ Could not load some data files (" + B1.esc(failed.join(", ")) +
              "). If you opened index.html directly from disk, serve it over http (or use the live site) so data can load.";
            B1.$("main").insertBefore(b, B1.$("main").firstChild);
          }
          B1.renderHome();
          ["reading", "writing", "listening", "speaking", "vault"].forEach(function (m) {
            if (B1[m] && B1[m].init) B1[m].init();
          });
        }
      });
    });
  });
})();
