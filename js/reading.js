/* Reading Lab: 45-minute sprint timer with pace checkpoints, official answer grid
   (auto-graded /32 against Cambridge keys) and the interactive mock rounds. */
(function () {
  "use strict";
  var B1 = window.B1;
  var R = (B1.reading = {});

  var timer = null;
  var cpState = {};           // checkpoint index -> { marked: bool, late: bool }
  var mode = "grid";
  var officialSel = 0;
  var gridPart = 1;
  var gridAnswers = B1.store.get("readingGrid", {});
  var mockSel = 0;
  var mockAnswers = {};       // round id -> { qnum: value }
  var mockCurrent = null;

  var GRID_PARTS = [
    { part: 1, qs: [1, 5], type: "ABC" },
    { part: 2, qs: [6, 10], type: "ABCDEFGH" },
    { part: 3, qs: [11, 15], type: "ABCD" },
    { part: 4, qs: [16, 20], type: "ABCDEFGH" },
    { part: 5, qs: [21, 26], type: "ABCD" },
    { part: 6, qs: [27, 32], type: "text" }
  ];

  /* ---------- sprint timer + checkpoints ---------- */
  function initTimer() {
    var cps = (B1.data.exam && B1.data.exam.readingCheckpoints) || {};
    timer = new B1.Timer({
      seconds: (cps.totalMinutes || 45) * 60,
      checkpoints: cps.checkpoints || [],
      onTick: function (left) {
        B1.$("#readingTime").textContent = timer.fmt(left);
        var box = B1.$("#readingTimerBox");
        box.classList.toggle("warn", left <= 6 * 60 && left > 0);
        box.classList.toggle("over", left === 0);
        B1.$("#readingPhase").textContent = phaseText();
      },
      onCheckpoint: function (cp) { renderCheckpoints(); },
      onEnd: function () {
        B1.$("#readingPhase").textContent = "Time! Pencils down — check your answers (buffer used).";
        renderCheckpoints();
      }
    });
    renderCheckpoints();
    B1.$("#btnReadStart").addEventListener("click", function () { timer.start(); });
    B1.$("#btnReadPause").addEventListener("click", function () { timer.pause(); B1.$("#readingPhase").textContent = "Paused"; });
    B1.$("#btnReadReset").addEventListener("click", function () {
      timer.reset(); cpState = {};
      B1.$("#readingPhase").textContent = "Ready — start when you open the paper";
      renderCheckpoints();
    });
  }

  function phaseText() {
    if (!timer.running) return "Paused";
    var elapsed = timer.total - timer.seconds;
    var cps = B1.data.exam.readingCheckpoints.checkpoints;
    var next = null;
    for (var i = 0; i < cps.length; i++) {
      if (elapsed < cps[i].atMin * 60) { next = cps[i]; break; }
    }
    if (!next) return "Final check window — review flagged questions";
    var mins = Math.floor(elapsed / 60), secs = elapsed % 60;
    return "Running · " + timer.fmt(timer.seconds) + " left · next pace gate P" + (cps.indexOf(next) + 1) + " at " + String(next.atMin).padStart(2, "0") + ":00";
  }

  function renderCheckpoints() {
    var host = B1.$("#readingCheckpoints");
    host.innerHTML = "";
    var elapsed = timer ? (timer.total - timer.seconds) : 0;
    B1.data.exam.readingCheckpoints.checkpoints.forEach(function (cp, i) {
      var li = B1.el("li");
      var st = cpState[i] || {};
      var passed = elapsed >= cp.atMin * 60;
      var chipTxt, cls;
      if (st.marked) {
        if (st.late) { chipTxt = "⚠ " + st.by + " behind"; cls = "cp-state late"; li.classList.add("late"); }
        else { chipTxt = "✓ on time"; cls = "cp-state ok"; li.classList.add("hit"); }
      } else if (passed) {
        chipTxt = "⏰ budget used"; cls = "cp-state late"; li.classList.add("late");
      } else {
        chipTxt = "waiting"; cls = "cp-state wait";
      }
      li.innerHTML = "<span class='cp-min'>" + String(cp.atMin).padStart(2, "0") + ":00</span>" +
        "<span>" + B1.esc(cp.label) + " <span class='muted tiny'>(Qs " + cp.expected + ")</span></span>" +
        "<span class='" + cls + "'>" + chipTxt + "</span>";
      if (!st.marked) {
        var btn = B1.el("button", "btn small secondary", "✓ Done");
        btn.addEventListener("click", function () {
          var now = timer.total - timer.seconds;
          var atSec = cp.atMin * 60;
          var s = cpState[i] = { marked: true, late: now > atSec };
          if (s.late) s.by = timer.fmt(now - atSec);
          renderCheckpoints();
        });
        li.appendChild(btn);
      }
      host.appendChild(li);
    });
  }

  R.elapsedMinutes = function () {
    if (!timer) return 0;
    var e = (timer.total - timer.seconds) / 60;
    return e >= 1 ? e : 0;
  };

  /* ---------- mode switch ---------- */
  function initMode() {
    B1.$$("#readingMode button").forEach(function (b) {
      b.addEventListener("click", function () {
        mode = b.dataset.mode;
        B1.$$("#readingMode button").forEach(function (x) { x.classList.toggle("active", x === b); });
        B1.$("#readingGridMode").classList.toggle("hidden", mode !== "grid");
        B1.$("#readingMockMode").classList.toggle("hidden", mode !== "mock");
      });
    });
  }

  /* ---------- official grid ---------- */
  function officialTest() { return B1.data.exam.officialTests[officialSel]; }

  function initGrid() {
    var sel = B1.$("#officialReadingTest");
    sel.innerHTML = B1.data.exam.officialTests.map(function (t, i) {
      return "<option value='" + i + "'>" + B1.esc(t.title) + "</option>";
    }).join("");
    sel.addEventListener("change", function () { officialSel = +sel.value; gridAnswers = B1.store.get("grid." + officialTest().id, {}); gridPart = 1; renderGrid(); });

    gridAnswers = B1.store.get("grid." + officialTest().id, {});

    var pt = B1.$("#readingGridParts");
    pt.innerHTML = GRID_PARTS.map(function (p) {
      return "<button data-part='" + p.part + "' " + (p.part === 1 ? "class='active'" : "") + ">P" + p.part + " · Q" + p.qs[0] + "–" + p.qs[1] + "</button>";
    }).join("");
    B1.$$("#readingGridParts button").forEach(function (b) {
      b.addEventListener("click", function () {
        gridPart = +b.dataset.part;
        B1.$$("#readingGridParts button").forEach(function (x) { x.classList.toggle("active", x === b); });
        renderGrid();
      });
    });
    renderGrid();

    B1.$("#btnOpenReadingPaper").addEventListener("click", function () {
      window.open(officialTest().urls.readingQP, "_blank", "noopener");
    });
    B1.$("#btnClearReadingGrid").addEventListener("click", function () {
      if (!confirm("Clear all answers for this paper?")) return;
      gridAnswers = {};
      B1.store.set("grid." + officialTest().id, {});
      renderGrid();
      B1.$("#readingGradeResult").innerHTML = "";
    });
    B1.$("#btnGradeReading").addEventListener("click", gradeGrid);
  }

  function renderGrid() {
    var key = officialTest().readingKey;
    var gp = GRID_PARTS[gridPart - 1];
    var host = B1.$("#readingAnswerGrid");
    host.innerHTML = "";
    for (var q = gp.qs[0]; q <= gp.qs[1]; q++) {
      var cell = B1.el("div", "cell");
      var qn = B1.el("div", "qn", String(q));
      cell.appendChild(qn);
      if (gp.type === "text") {
        var inp = B1.el("input");
        inp.type = "text"; inp.value = gridAnswers[q] || ""; inp.maxLength = 12;
        inp.setAttribute("aria-label", "Question " + q + " answer (one word)");
        inp.addEventListener("input", function (q, inp) {
          return function () { gridAnswers[q] = inp.value; B1.store.set("grid." + officialTest().id, gridAnswers); };
        }(q, inp));
        cell.appendChild(inp);
      } else {
        var sel = B1.el("select");
        sel.setAttribute("aria-label", "Question " + q + " answer");
        sel.innerHTML = "<option value=''>–</option>" + gp.type.split("").map(function (l) {
          return "<option value='" + l + "'" + (gridAnswers[q] === l ? " selected" : "") + ">" + l + "</option>";
        }).join("");
        sel.addEventListener("change", function (q, sel) {
          return function () { gridAnswers[q] = sel.value; B1.store.set("grid." + officialTest().id, gridAnswers); };
        }(q, sel));
        cell.appendChild(sel);
      }
      host.appendChild(cell);
    }
  }

  function norm(v) { return String(v || "").toLowerCase().trim().replace(/[^a-z0-9]/g, ""); }

  function gradeGrid() {
    var test = officialTest();
    var key = test.readingKey;
    var correct = 0, blank = 0, results = [];
    for (var q = 1; q <= 32; q++) {
      var a = gridAnswers[q], k = key[q];
      var ok;
      if (Array.isArray(k)) { ok = k.some(function (x) { return norm(x) === norm(a); }); }
      else { ok = String(a || "").toUpperCase() === String(k); }
      if (!a || !String(a).trim()) blank++;
      if (ok) correct++;
      results.push({ q: q, ok: ok, a: a, k: k });
    }
    var pct = Math.round(correct / 32 * 100);
    var html = "<div class='result-summary'><span class='score'>" + correct + "/32</span> (" + pct + "%) — " +
      "<b>" + B1.esc(test.title) + "</b>" + (blank ? " · " + blank + " unanswered" : "") + "</div>";
    // per-part breakdown
    var byPart = {};
    GRID_PARTS.forEach(function (p) {
      var c = 0, n = 0;
      for (var q = p.qs[0]; q <= p.qs[1]; q++) { n++; if (results[q - 1].ok) c++; }
      byPart[p.part] = c + "/" + n;
    });
    html += "<div class='chips'>" + GRID_PARTS.map(function (p) {
      return "<span class='chip parts'>P" + p.part + ": " + byPart[p.part] + "</span>";
    }).join("") + "</div>";
    // wrong answers detail
    var wrong = results.filter(function (r) { return !r.ok; });
    if (wrong.length) {
      html += "<p class='tiny muted'>Review these (correct answers shown):</p><ul class='tiny'>";
      wrong.slice(0, 32).forEach(function (r) {
        html += "<li>Q" + r.q + ": you wrote <b>" + B1.esc(String(r.a || "—")) + "</b> → correct: <b>" +
          B1.esc(Array.isArray(r.k) ? r.k.join(" / ") : r.k) + "</b></li>";
      });
      html += "</ul>";
    } else {
      html += "<p class='tiny'>Perfect score — 32/32. 🎯</p>";
    }
    B1.$("#readingGradeResult").innerHTML = html;
    B1.addScore(test.title, "Reading", correct, 32);
    var mins = R.elapsedMinutes();
    if (mins >= 1) B1.addReadingTime(test.title, mins);
    B1.$("#view-reading").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- interactive mock rounds ---------- */
  function initMocks() {
    var host = B1.$("#mockRoundList");
    host.innerHTML = B1.data.reading_mocks.rounds.map(function (r, i) {
      return "<button data-i='" + i + "' " + (i === 0 ? "class='active'" : "") + ">" + B1.esc(r.title) + " <span class='muted tiny'>· " + r.badge + "</span></button>";
    }).join("");
    B1.$$("#mockRoundList button").forEach(function (b) {
      b.addEventListener("click", function () {
        mockSel = +b.dataset.i;
        B1.$$("#mockRoundList button").forEach(function (x) { x.classList.toggle("active", x === b); });
        renderMock();
      });
    });
    renderMock();
  }

  function renderMock() {
    var round = B1.data.reading_mocks.rounds[mockSel];
    mockCurrent = round;
    mockAnswers = B1.store.get("mock." + round.id, {});
    var host = B1.$("#mockRoundArea");
    host.innerHTML = "";
    var card = B1.el("div", "card");
    card.innerHTML = "<h2>" + B1.esc(round.title) + "</h2><p class='muted'>" + B1.esc(round.subtitle) + "</p>";
    round.parts.forEach(function (p) { card.appendChild(renderMockPart(p)); });
    var btn = B1.el("button", "btn", "✔ Grade this round");
    btn.addEventListener("click", gradeMock);
    var clear = B1.el("button", "btn secondary", "Clear answers");
    clear.addEventListener("click", function () {
      if (!confirm("Clear your answers for this round?")) return;
      mockAnswers = {}; B1.store.set("mock." + round.id, {}); renderMock();
    });
    var row = B1.el("div", "btnrow");
    row.appendChild(btn); row.appendChild(clear);
    card.appendChild(row);
    var res = B1.el("div"); res.id = "mockGradeResult";
    card.appendChild(res);
    host.appendChild(card);
  }

  function gapInput(q, round) {
    var inp = B1.el("input");
    inp.type = "text";
    inp.className = "gapinput";
    inp.style.width = "110px";
    inp.style.minHeight = "38px";
    inp.value = mockAnswers[q] || "";
    inp.setAttribute("aria-label", "Gap " + q);
    inp.addEventListener("input", function () { mockAnswers[q] = inp.value; B1.store.set("mock." + round.id, mockAnswers); });
    return inp;
  }

  function renderMockPart(p) {
    var box = B1.el("div", "qpart");
    box.style.margin = "14px 0 6px";
    var head = B1.el("h3", null, "Part " + p.part);
    box.appendChild(head);
    if (p.title) box.appendChild(B1.el("p", "muted tiny", "“" + B1.esc(p.title) + "”"));

    if (p.type === "mcq3" || p.type === "mcq4") {
      box.appendChild(B1.el("p", "muted tiny", B1.esc(p.instructions)));
      p.items.forEach(function (it) {
        var q = B1.el("div", "qitem");
        var inner = "<div class='qhead'><span class='qnum'>" + it.q + "</span><div class='qtext'>" +
          (it.sign ? "<div class='signnotice'>" + B1.esc(it.sign) + "</div>" : "") +
          (it.stem ? B1.esc(it.stem) : "") + "</div></div>";
        var list = B1.el("ul", "opts");
        it.options.forEach(function (opt, oi) {
          var li = B1.el("li");
          var chosen = String(mockAnswers[it.q]) === String(oi) ? " chosen" : "";
          li.innerHTML = "<label class='" + chosen + "'><input type='radio' name='q" + it.q + "' value='" + oi + "'" +
            (String(mockAnswers[it.q]) === String(oi) ? " checked" : "") + "><span><b>" + String.fromCharCode(65 + oi) + ".</b> " + B1.esc(opt) + "</span></label>";
          li.querySelector("input").addEventListener("change", function () {
            mockAnswers[it.q] = oi;
            B1.store.set("mock." + mockCurrent.id, mockAnswers);
            B1.$$("input[name=q" + it.q + "]", list).forEach(function () {});
            B1.$$("label", list).forEach(function (l, idx) { l.classList.toggle("chosen", String(idx) === String(oi)); });
          });
          list.appendChild(li);
        });
        q.innerHTML = inner;
        q.appendChild(list);
        box.appendChild(q);
      });
    }

    else if (p.type === "match") {
      box.appendChild(B1.el("p", "muted tiny", B1.esc(p.instructions)));
      var bank = B1.el("div", "sentencebank");
      p.texts.forEach(function (t) {
        bank.appendChild(B1.el("div", "sent", "<b>" + t.label + ".</b> " + B1.esc(t.text)));
      });
      box.appendChild(bank);
      var pl = B1.el("div", "peoplelist");
      p.items.forEach(function (it) {
        var person = p.people.filter(function (x) { return x.name === it.person; })[0];
        var card = B1.el("div", "person-card");
        card.innerHTML = "<b>" + B1.esc(it.person) + ":</b> " + B1.esc(person ? person.desc : "");
        var row = B1.el("div", "btnrow");
        row.style.alignItems = "center";
        row.innerHTML = "<span class='qnum' style='min-width:30px;font-weight:800;color:var(--teal)'>" + it.q + "</span>";
        var sel = B1.el("select", "matchsel");
        sel.setAttribute("aria-label", "Match for " + it.person);
        sel.innerHTML = "<option value=''>choose A–H</option>" + "ABCDEFGH".split("").map(function (l) {
          return "<option value='" + l + "'" + (mockAnswers[it.q] === l ? " selected" : "") + ">" + l + "</option>";
        }).join("");
        sel.addEventListener("change", function () { mockAnswers[it.q] = sel.value; B1.store.set("mock." + mockCurrent.id, mockAnswers); });
        row.appendChild(sel);
        card.appendChild(row);
        pl.appendChild(card);
      });
      box.appendChild(pl);
    }

    else if (p.type === "gapped" || p.type === "mcqcloze" || p.type === "opencloze") {
      box.appendChild(B1.el("p", "muted tiny", B1.esc(p.instructions)));
      p.paras.forEach(function (para) {
        var pass = B1.el("p", "passage");
        var parts = para.split(/(\{\{\d+\}\})/);
        parts.forEach(function (seg) {
          var m = seg.match(/\{\{(\d+)\}\}/);
          if (m) {
            var q = +m[1];
            var span = B1.el("span", "gapspan");
            span.appendChild(B1.el("span", "gapnum", String(q) + " "));
            if (p.type === "gapped") {
              var sel = B1.el("select", "matchsel");
              sel.setAttribute("aria-label", "Gap " + q + " sentence");
              sel.innerHTML = "<option value=''>A–H</option>" + "ABCDEFGH".split("").map(function (l) {
                return "<option value='" + l + "'" + (mockAnswers[q] === l ? " selected" : "") + ">" + l + "</option>";
              }).join("");
              sel.addEventListener("change", function () { mockAnswers[q] = sel.value; B1.store.set("mock." + mockCurrent.id, mockAnswers); });
              span.appendChild(sel);
            } else if (p.type === "mcqcloze") {
              var item = p.items.filter(function (x) { return x.q === q; })[0];
              var sel2 = B1.el("select");
              sel2.style.minHeight = "38px";
              sel2.setAttribute("aria-label", "Gap " + q + " word");
              sel2.innerHTML = "<option value=''>?</option>" + item.options.map(function (o, oi) {
                return "<option value='" + oi + "'" + (String(mockAnswers[q]) === String(oi) ? " selected" : "") + ">" + B1.esc(o) + "</option>";
              }).join("");
              sel2.addEventListener("change", function () { mockAnswers[q] = +sel2.value; B1.store.set("mock." + mockCurrent.id, mockAnswers); });
              span.appendChild(sel2);
            } else {
              span.appendChild(gapInput(q, mockCurrent));
            }
            pass.appendChild(span);
          } else if (seg) {
            pass.appendChild(document.createTextNode(seg));
          }
        });
        box.appendChild(pass);
      });
      if (p.type === "gapped") {
        var bank = B1.el("div", "sentencebank");
        p.sentences.forEach(function (s) {
          bank.appendChild(B1.el("div", "sent", "<b>" + s.label + ".</b> " + B1.esc(s.text)));
        });
        box.appendChild(bank);
      }
    }

    return box;
  }

  function norm(v) { return String(v || "").toLowerCase().trim().replace(/[^a-z0-9]/g, ""); }

  function gradeMock() {
    var round = mockCurrent;
    var total = 0, correct = 0, notes = [];
    round.parts.forEach(function (p) {
      p.items.forEach(function (it) {
        total++;
        var a = mockAnswers[it.q];
        var ok = false;
        if (p.type === "mcq3" || p.type === "mcq4" || p.type === "mcqcloze") {
          ok = String(a) === String(it.answer);
        } else if (p.type === "match" || p.type === "gapped") {
          ok = String(a || "").toUpperCase() === String(it.answer);
        } else {
          ok = it.accept.some(function (x) { return norm(x) === norm(a); });
        }
        if (ok) correct++;
        else {
          var right = (p.type === "mcq3" || p.type === "mcq4") ? String.fromCharCode(65 + it.answer) :
                      (p.type === "mcqcloze") ? it.options[it.answer] :
                      (p.type === "match" || p.type === "gapped") ? it.answer : it.accept.join(" / ");
          notes.push({ q: it.q, part: p.part, right: right, note: it.note || null });
        }
      });
    });
    var html = "<div class='result-summary'><span class='score'>" + correct + "/" + total + "</span> — <b>" + B1.esc(round.title) + "</b></div>";
    if (notes.length) {
      html += "<p class='tiny muted'>Review:</p><ul class='tiny'>";
      notes.forEach(function (n) {
        html += "<li>Q" + n.q + " (Part " + n.part + "): correct = <b>" + B1.esc(n.right) + "</b>" +
          (n.note ? " — <i>" + B1.esc(n.note) + "</i>" : "") + "</li>";
      });
      html += "</ul>";
    } else {
      html += "<p class='tiny'>Perfect round — every question correct. 🎯</p>";
    }
    B1.$("#mockGradeResult").innerHTML = html;
    B1.addScore(round.title, "Reading (mock)", correct, total);
    var mins = R.elapsedMinutes();
    if (mins >= 1) B1.addReadingTime(round.title, mins);
  }

  /* ---------- external links ---------- */
  function renderExternal() {
    var host = B1.$("#readingExternalLinks");
    var dateHost = B1.$("#readVerifiedDate");
    if (dateHost) dateHost.textContent = B1.data.resources.lastVerified;
    var items = [];
    B1.data.resources.groups.forEach(function (g) {
      if (g.id === "interactive-reading") g.items.forEach(function (x) { items.push(x); });
    });
    host.innerHTML = items.map(function (x) {
      return "<div class='rescard'><div class='rtitle'>" + B1.esc(x.title) + "</div>" +
        "<div class='chips'>" + x.parts.map(function (p) { return "<span class='chip parts'>" + B1.esc(p) + "</span>"; }).join("") +
        "<span class='chip ok'>2020+ FORMAT</span><span class='chip date'>Verified: " + B1.esc(B1.data.resources.lastVerified) + "</span></div>" +
        "<p class='tiny muted'>" + B1.esc(x.desc) + "</p>" +
        "<a class='link' target='_blank' rel='noopener' href='" + x.url + "'>" + B1.esc(x.url) + " ↗</a></div>";
    }).join("");
  }

  R.init = function () {
    initTimer();
    initMode();
    initGrid();
    initMocks();
    renderExternal();
  };
})();
