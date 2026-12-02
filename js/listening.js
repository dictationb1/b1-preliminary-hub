/* Listening Studio: sticky audio player, 30-min paper timer + 6-min transfer timer,
   answer sheet whose state PERSISTS across part-tab switches (localStorage-backed),
   auto-grading /25 with Cambridge's accepted misspellings, and the part-by-part launcher. */
(function () {
  "use strict";
  var B1 = window.B1;
  var L = (B1.listening = {});

  var audio, fileURL = null;
  var paperTimer = null, transferTimer = null;
  var testSel = 0;
  var part = 1;   // current part tab 1..4
  var answers = B1.store.get("listeningSheet", {});  // { testId: { qnum: value } }  ← PERSISTED STATE

  var PARTS = [
    { part: 1, qs: [1, 7], type: "ABC", label: "Part 1 — 7 short recordings (picture MCQ)" },
    { part: 2, qs: [8, 13], type: "ABC", label: "Part 2 — 6 dialogues (gist MCQ)" },
    { part: 3, qs: [14, 19], type: "text", label: "Part 3 — gap-fill (1–2 words / number)" },
    { part: 4, qs: [20, 25], type: "ABC", label: "Part 4 — interview (detail MCQ)" }
  ];

  function test() { return B1.data.exam.officialTests[testSel]; }
  function sheet() {
    var id = test().id;
    if (!answers[id]) answers[id] = {};
    return answers[id];
  }
  function saveSheet() { B1.store.set("listeningSheet", answers); }

  /* ---------- sticky audio dock ---------- */
  function initAudio() {
    audio = B1.$("#listeningAudio");
    var fi = B1.$("#audioFileInput");
    fi.addEventListener("change", function () {
      if (!fi.files.length) return;
      if (fileURL) URL.revokeObjectURL(fileURL);
      fileURL = URL.createObjectURL(fi.files[0]);
      audio.src = fileURL;
      B1.$("#audioNowPlaying").innerHTML = "▶ Playing <b>" + B1.esc(fi.files[0].name) + "</b> from this device — audio stays pinned while you scroll.";
    });
    var ui = B1.$("#audioUrlInput");
    ui.addEventListener("change", function () {
      if (!ui.value.trim()) return;
      audio.src = ui.value.trim();
      B1.$("#audioNowPlaying").innerHTML = "▶ Streaming from URL: <span class='kbd'>" + B1.esc(ui.value.trim().slice(0, 80)) + "</span>";
    });
    B1.$("#btnAudioMinus10").addEventListener("click", function () { audio.currentTime = Math.max(0, audio.currentTime - 10); });
    B1.$("#btnAudioPlus10").addEventListener("click", function () { audio.currentTime = Math.min(audio.duration || 1e9, audio.currentTime + 10); });
    B1.$("#btnAudioRestart").addEventListener("click", function () { audio.currentTime = 0; audio.play().catch(function () {}); });
  }

  /* ---------- timers ---------- */
  function initTimers() {
    paperTimer = new B1.Timer({
      seconds: 30 * 60,
      onTick: function (left) {
        B1.$("#listeningTime").textContent = paperTimer.fmt(left);
        var box = B1.$("#listeningTimerBox");
        box.classList.toggle("warn", left <= 2 * 60 && left > 0);
        box.classList.toggle("over", left === 0);
      },
      onEnd: function () { offerTransfer(); }
    });
    transferTimer = new B1.Timer({
      seconds: 6 * 60,
      onTick: function (left) {
        B1.$("#transferTime").textContent = transferTimer.fmt(left);
        var box = B1.$("#transferTimerBox");
        box.classList.toggle("warn", left <= 60 && left > 0);
      },
      onEnd: function () {
        B1.$("#transferTimerBox").classList.add("done");
        B1.$("#transferTimerBox").querySelector(".label").textContent = "Transfer time over — paper collected";
      }
    });
    B1.$("#btnListenStart").addEventListener("click", function () { paperTimer.start(); });
    B1.$("#btnListenReset").addEventListener("click", function () { paperTimer.reset(); });
    B1.$("#btnTransferStart").addEventListener("click", startTransfer);
  }

  function offerTransfer() {
    if (confirm("⏰ 30 minutes are up. In the real exam you now get 6 minutes to transfer your answers to the answer sheet. Start the 6-minute transfer timer?")) {
      startTransfer();
    }
  }
  function startTransfer() {
    var box = B1.$("#transferTimerBox");
    box.classList.remove("hidden", "done", "warn");
    box.querySelector(".label").textContent = "Answer-transfer timer";
    transferTimer.reset();
    transferTimer.start();
  }

  /* ---------- answer sheet (state persists across part switches) ---------- */
  function initSheet() {
    var sel = B1.$("#officialListeningTest");
    sel.innerHTML = B1.data.exam.officialTests.map(function (t, i) {
      return "<option value='" + i + "'>" + B1.esc(t.title) + "</option>";
    }).join("");
    sel.addEventListener("change", function () {
      testSel = +sel.value;   // answers for the other test are kept — switching back restores them
      part = 1;
      renderPartTabs();
      renderSheet();
    });

    renderPartTabs();
    renderSheet();

    B1.$("#btnGradeListening").addEventListener("click", gradeSheet);
    B1.$("#btnClearListeningSheet").addEventListener("click", function () {
      if (!confirm("Clear all answers for this test?")) return;
      answers[test().id] = {};
      saveSheet();
      renderSheet();
      B1.$("#listeningGradeResult").innerHTML = "";
    });
  }

  function renderPartTabs() {
    var host = B1.$("#listeningPartTabs");
    host.innerHTML = PARTS.map(function (p) {
      return "<button data-part='" + p.part + "'" + (p.part === part ? " class='active'" : "") + ">P" + p.part + " · Q" + p.qs[0] + "–" + p.qs[1] + "</button>";
    }).join("");
    B1.$$("#listeningPartTabs button").forEach(function (b) {
      b.addEventListener("click", function () {
        part = +b.dataset.part;   // ← state is NOT touched: answers live in `sheet()`, not the DOM
        renderPartTabs();
        renderSheet();
      });
    });
  }

  function renderSheet() {
    var p = PARTS[part - 1];
    var sh = sheet();
    var host = B1.$("#listeningAnswerArea");
    host.innerHTML = "<p class='muted tiny'>" + B1.esc(p.label) + " — your answers are saved the moment you type them and survive every part switch.</p>";
    var grid = B1.el("div", "answer-grid");
    for (var q = p.qs[0]; q <= p.qs[1]; q++) {
      var cell = B1.el("div", "cell");
      cell.appendChild(B1.el("div", "qn", String(q)));
      if (p.type === "text") {
        var inp = B1.el("input");
        inp.type = "text";
        inp.value = sh[q] || "";
        inp.maxLength = 25;
        inp.setAttribute("aria-label", "Question " + q);
        inp.addEventListener("input", function (q, inp) {
          return function () { sh[q] = inp.value; saveSheet(); };
        }(q, inp));
        cell.appendChild(inp);
      } else {
        var sel = B1.el("select");
        sel.setAttribute("aria-label", "Question " + q);
        sel.innerHTML = "<option value=''>–</option>" + "ABC".split("").map(function (l) {
          return "<option value='" + l + "'" + (sh[q] === l ? " selected" : "") + ">" + l + "</option>";
        }).join("");
        sel.addEventListener("change", function (q, sel) {
          return function () { sh[q] = sel.value; saveSheet(); };
        }(q, sel));
        cell.appendChild(sel);
      }
      grid.appendChild(cell);
    }
    host.appendChild(grid);
  }

  function norm(v) { return String(v || "").toLowerCase().trim().replace(/[^a-z0-9]/g, ""); }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var d = [];
    for (var i = 0; i <= a.length; i++) d[i] = [i];
    for (var j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return d[a.length][b.length];
  }

  function gradeSheet() {
    var t = test(), key = t.listeningKey, sh = sheet();
    var correct = 0, blank = 0, details = [];
    for (var q = 1; q <= 25; q++) {
      var k = key[q], a = sh[q];
      var ok;
      if (Array.isArray(k)) {
        var na = norm(a);
        ok = k.some(function (x) { return norm(x) === na; }) || (na.length >= 5 && k.some(function (x) { return lev(norm(x), na) <= 1; }));
      } else {
        ok = String(a || "").toUpperCase() === String(k);
      }
      if (!a || !String(a).trim()) blank++;
      if (ok) correct++;
      details.push({ q: q, ok: ok, a: a, k: k });
    }
    var html = "<div class='result-summary'><span class='score'>" + correct + "/25</span> — <b>" + B1.esc(t.title) + "</b>" +
      (blank ? " · " + blank + " unanswered" : "") + "</div>";
    PARTS.forEach(function (p) {
      var c = 0;
      for (var q = p.qs[0]; q <= p.qs[1]; q++) if (details[q - 1].ok) c++;
      html += "<span class='chip parts'>P" + p.part + ": " + c + "/" + (p.qs[1] - p.qs[0] + 1) + "</span> ";
    });
    html += "<br>";
    var wrong = details.filter(function (d) { return !d.ok; });
    if (wrong.length) {
      html += "<p class='tiny muted'>Review (accepted answers shown — Cambridge allows the listed misspellings):</p><ul class='tiny'>";
      wrong.forEach(function (d) {
        html += "<li>Q" + d.q + ": you wrote <b>" + B1.esc(String(d.a || "—")) + "</b> → correct: <b>" +
          B1.esc(Array.isArray(d.k) ? d.k.join(" / ") : d.k) + "</b></li>";
      });
      html += "</ul>";
    } else {
      html += "<p class='tiny'>Perfect — 25/25. 🎯</p>";
    }
    B1.$("#listeningGradeResult").innerHTML = html;
    B1.addScore(t.title, "Listening", correct, 25);
  }

  /* ---------- part-by-part launcher ---------- */
  var launcherPart = "p1";
  var LAUNCH_KEYS = {
    p1: "Listening P1", p2: "Listening P2", p3: "Listening P3", p4: "Listening P4",
    full: "Listening P1–P4"
  };

  function initLauncher() {
    B1.$$("#listeningLauncherParts button").forEach(function (b) {
      b.addEventListener("click", function () {
        launcherPart = b.dataset.lp;
        B1.$$("#listeningLauncherParts button").forEach(function (x) { x.classList.toggle("active", x === b); });
        renderLauncher();
      });
    });
    renderLauncher();
  }

  function renderLauncher() {
    var want = LAUNCH_KEYS[launcherPart];
    var items = [];
    B1.data.resources.groups.forEach(function (g) {
      if (g.id === "interactive-listening") g.items.forEach(function (x) { items.push(x); });
      if (g.id === "official-core" && launcherPart === "full") {
        // the official complete tests with audio
        g.items.forEach(function (x) { if (x.kind === "zip") items.push(x); });
      }
    });
    var shown = items.filter(function (x) { return x.parts.indexOf(want) >= 0 || (launcherPart === "full" && x.parts.indexOf("All") >= 0); });
    var host = B1.$("#listeningLauncherArea");
    host.innerHTML = shown.map(function (x) {
      return "<div class='rescard'><div class='rtitle'>" + B1.esc(x.title) + "</div>" +
        "<div class='chips'><span class='chip ok'>2020+ FORMAT</span>" +
        (x.paid ? "<span class='chip paid'>" + (x.paid === "partial" ? "PARTLY PAID" : "PAID") + "</span>" : "<span class='chip'>FREE</span>") +
        "<span class='chip date'>Verified: " + B1.esc(B1.data.resources.lastVerified) + "</span></div>" +
        "<p class='tiny muted'>" + B1.esc(x.desc) + "</p>" +
        "<a class='link' target='_blank' rel='noopener' href='" + x.url + "'>" + B1.esc(x.url) + " ↗</a></div>";
    }).join("") || "<p class='muted'>No links for this filter.</p>";
  }

  L.init = function () {
    initAudio();
    initTimers();
    initSheet();
    initLauncher();
  };
})();
