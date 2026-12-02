/* Writing Studio: 45-min timer (22+23 split), task prompts with the 4-note email checklist,
   live word counter (85–115 zone), the E1–E6 live scanner and draft autosave. */
(function () {
  "use strict";
  var B1 = window.B1;
  var W = (B1.writing = {});

  var TASKS = {
    p1: {
      title: "Part 1 — Email (compulsory, 20 marks)",
      intro: "You have received this email from your English friend, Alex.",
      email: "From: Alex\n\nHi!\n\nHow are you? Next month I'm coming to your country for a week with my family — I'm so excited!\n\nCan you tell me what the weather will be like, so we know what clothes to bring? Also, is there one place we really must visit? And what food should we try while we're there? One more thing — my little sister loves animals. Is there anywhere she'd enjoy?\n\nSee you soon!\nAlex",
      task: "Now write your reply email to Alex in about 100 words. You must use ALL FOUR notes:",
      notes: [
        "Note 1 — the weather + what clothes to bring",
        "Note 2 — one place the family must visit",
        "Note 3 — food they should try",
        "Note 4 — somewhere for an animal-loving little sister"
      ]
    },
    p2a: {
      title: "Part 2 — Article (choice task, 20 marks)",
      task: "Your English teacher has asked you to write an article for the school magazine about the best way to spend a day in your town.",
      write: "Write your article in about 100 words. Say where to go, what to do, and why visitors will enjoy it. Give your article a title."
    },
    p2b: {
      title: "Part 2 — Story (choice task, 20 marks)",
      task: "Your teacher has asked you to write a story for the school magazine.",
      write: "The story must begin with this sentence: 'When I opened the box, I could not believe my eyes.' Write your story in about 100 words."
    }
  };

  var current = "p1";
  var timer = null;
  var part = 1;
  var scanDebounce = null;
  var noteChecks = B1.store.get("writingNotes", {});

  function drafts() {
    if (typeof B1.progress.writingDraft !== "object" || !B1.progress.writingDraft) B1.progress.writingDraft = {};
    return B1.progress.writingDraft;
  }

  /* ---------- timer ---------- */
  function initTimer() {
    var g = B1.data.exam.writingGuidance;
    timer = new B1.Timer({
      seconds: 45 * 60,
      checkpoints: [{ atMin: g.part1Minutes, label: "Part 1 done — switch to Part 2" }],
      onTick: function (left) {
        B1.$("#writingTime").textContent = timer.fmt(left);
        var box = B1.$("#writingTimerBox");
        box.classList.toggle("warn", left <= 3 * 60 && left > 0);
        box.classList.toggle("over", left === 0);
        updatePhase();
      },
      onCheckpoint: function (cp) {
        if (part === 1) {
          if (confirm("⏰ 22:00 — Part 1 time is up. Cambridge expects you to move to Part 2 now. Switch task?")) {
            switchTask("p2a");
          }
          B1.$("#writingPhase").textContent = "Part 1 time over — switch to Part 2 (23 minutes left)";
        }
      },
      onEnd: function () { B1.$("#writingPhase").textContent = "Time! Pencils down."; }
    });
    updatePhase();
    B1.$("#btnWriteStart").addEventListener("click", function () { timer.start(); });
    B1.$("#btnWritePause").addEventListener("click", function () { timer.pause(); updatePhase("Paused"); });
    B1.$("#btnWriteReset").addEventListener("click", function () { timer.reset(); part = 1; updatePhase(); });
    B1.$("#btnWriteSwitchPart").addEventListener("click", function () { switchTask(part === 1 ? "p2a" : "p1"); });
  }

  function updatePhase(override) {
    var el = B1.$("#writingPhase");
    if (override) { el.textContent = override; return; }
    var left = timer.seconds;
    el.textContent = (part === 1 ? "Part 1 Email — 22:00" : "Part 2 Article/Story — 23:00") +
      (timer.running ? " · " + timer.fmt(left) + " left" : " (stopped)");
  }

  function switchTask(id) {
    part = id === "p1" ? 1 : 2;
    setCurrent(id);
  }

  /* ---------- tasks ---------- */
  function initTasks() {
    B1.$$("#writingTaskSel button").forEach(function (b) {
      b.addEventListener("click", function () {
        setCurrent(b.dataset.task);
        if (b.dataset.task === "p1") part = 1; else part = 2;
        updatePhase();
      });
    });
    setCurrent(current);
  }

  function setCurrent(id) {
    current = id;
    B1.$$("#writingTaskSel button").forEach(function (b) { b.classList.toggle("active", b.dataset.task === id); });
    var t = TASKS[id];
    var host = B1.$("#writingTaskText");
    var html = "<h3>" + B1.esc(t.title) + "</h3>";
    if (t.email) {
      html += "<div class='scriptbox' style='white-space:pre-wrap'>" + B1.esc(t.email) + "</div>";
    }
    html += "<p>" + B1.esc(t.task) + "</p>";
    if (t.write) html += "<p class='muted'>" + B1.esc(t.write) + "</p>";
    host.innerHTML = html;

    var chk = B1.$("#writingNotesChecklist");
    if (t.notes) {
      chk.innerHTML = "<h3>✅ The 4 notes = your Content marks — tick each one only when it is really answered</h3><ul class='opts'>";
      t.notes.forEach(function (n, i) {
        var on = noteChecks[id + i] ? " checked" : "";
        chk.innerHTML += "<li><label class='" + (noteChecks[id + i] ? "chosen" : "") + "'><input type='checkbox' data-note='" + id + i + "'" + on + "><span>" + B1.esc(n) + "</span></label></li>";
      });
      chk.innerHTML += "</ul><p class='tiny muted'>Miss ONE note and your Content band drops — the examiner counts the notes, not the words.</p>";
      B1.$$("input[data-note]", chk).forEach(function (inp) {
        inp.addEventListener("change", function () {
          noteChecks[inp.dataset.note] = inp.checked;
          B1.store.set("writingNotes", noteChecks);
          inp.closest("label").classList.toggle("chosen", inp.checked);
        });
      });
    } else {
      chk.innerHTML = "";
    }
    var ed = B1.$("#writingEditor");
    ed.value = drafts()[id] || "";
    countWords();
    runScan();
  }

  /* ---------- editor + word counter ---------- */
  function initEditor() {
    var ed = B1.$("#writingEditor");
    ed.addEventListener("input", function () {
      drafts()[current] = ed.value;
      B1.saveProgress();
      countWords();
      if (scanDebounce) clearTimeout(scanDebounce);
      scanDebounce = setTimeout(runScan, 900);
    });
    ed.value = drafts()[current] || "";
    countWords();

    B1.$("#btnScanWriting").addEventListener("click", runScan);
    B1.$("#btnWILaunch").addEventListener("click", function () {
      window.open("https://writeandimprove.com/", "_blank", "noopener");
    });

    var g = B1.data.exam.writingGuidance;
    B1.$("#writingSubscales").innerHTML =
      g.part1Checklist.map(function (c) { return "<li>" + B1.esc(c) + "</li>"; }).join("") +
      B1.data.exam.papers.filter(function (p) { return p.id === "writing"; })[0].subscales.map(function (s) {
        return "<li><b>" + B1.esc(s.name) + ":</b> " + B1.esc(s.desc) + "</li>";
      }).join("");
  }

  function countWords() {
    var text = B1.$("#writingEditor").value.trim();
    var n = text ? text.split(/\s+/).length : 0;
    B1.$("#wordCount").textContent = n;
    var zone = B1.data.exam.writingGuidance.wordZone;
    var fill = B1.$("#wordFill");
    var pct = Math.min(100, n / 130 * 100);
    fill.style.width = pct + "%";
    fill.classList.toggle("inzone", n >= zone[0] && n <= zone[1]);
    fill.parentElement.title = n < zone[0] ? "Keep going — the task expects about 100 words" :
      (n > zone[1] ? "Over the optimal zone — plan to trim" : "In the optimal zone");
  }

  /* ---------- E1–E6 live scanner ---------- */
  function runScan() {
    var text = B1.$("#writingEditor").value;
    var res = B1.scan(text);
    var host = B1.$("#scanResults");
    if (!text.trim()) { host.innerHTML = ""; return; }
    var chips = "<div class='chips'>" + ["E1", "E2", "E3", "E4", "E5", "E6"].map(function (c) {
      var n = res.counts[c];
      return "<span class='chip " + (n ? "warn" : "ok") + "'>" + c + ": " + n + "</span>";
    }).join("") + "</div>";
    var html = "";
    if (res.total) {
      html = "<h3>🔍 E1–E6 scan — " + res.total + " match" + (res.total > 1 ? "es" : "") + "</h3>" + chips +
        "<ul class='scan-list'>" + res.hits.map(function (h) {
          return "<li><span class='ecode'>" + h.code + "</span> “" + B1.esc(h.text) + "”<br><span class='fixline'>✚ " + B1.esc(h.why) + "</span></li>";
        }).join("") + "</ul>";
    } else {
      html = "<h3>🔍 E1–E6 scan</h3>" + chips +
        "<p class='tiny muted'>No watch-list errors detected in this draft. Keep the good habits — and re-scan after every big edit.</p>";
    }
    host.innerHTML = html;
  }

  W.init = function () {
    initTimer();
    initTasks();
    initEditor();
  };
})();
