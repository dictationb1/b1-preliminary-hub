/* Speaking Studio: 8 visual rounds (Part 2 photo + Part 3 mind-map + Part 4 questions),
   official interlocutor frame + 3 back-up prompts, part timers, MediaRecorder,
   E1–E6 self-tally and the 4 official Cambridge videos with examiner comments. */
(function () {
  "use strict";
  var B1 = window.B1;
  var S = (B1.speaking = {});

  var current = 0;
  var timers = {};

  /* ---------- round rendering ---------- */
  function initRounds() {
    var rounds = B1.data.speaking_rounds.rounds;
    var nav = B1.$("#speakingRoundNav");
    nav.innerHTML = rounds.map(function (r, i) {
      return "<button data-i='" + i + "'" + (i === 0 ? " class='active'" : "") + ">" + (i + 1) + "</button>";
    }).join("");
    B1.$$("#speakingRoundNav button").forEach(function (b) {
      b.addEventListener("click", function () {
        current = +b.dataset.i;
        B1.$$("#speakingRoundNav button").forEach(function (x) { x.classList.toggle("active", x === b); });
        renderRound();
      });
    });
    renderRound();
  }

  function renderRound() {
    var data = B1.data.speaking_rounds;
    var r = data.rounds[current];
    var frame = data.officialFrame;
    stopTimers();

    B1.$("#speakingRoundTitle").textContent = "Round " + (current + 1) + " — " + r.topic;

    // Part 2
    B1.$("#part2Script").innerHTML = "<span class='speaker'>Interlocutor:</span> " +
      B1.esc(frame.part2Frame.replace("{scene}", "'" + r.photoScene + "'")) +
      "<br><span class='speaker'>Candidate:</span> describes the photograph for about 1 minute — the other candidate just listens.";
    var img = B1.$("#part2Photo");
    img.src = "./" + r.photo;
    img.alt = "Part 2 prompt: " + r.photoScene;
    resetChip("part2Countdown", "01:00", 60);

    // Part 3
    B1.$("#part3Script").innerHTML = "<span class='speaker'>Interlocutor:</span> " +
      B1.esc(frame.part3Frame.replace("{situation}", r.part3.situation).replace("{task}", r.part3.task));
    var map = B1.$("#part3Visual");
    map.src = "./" + r.part3.visual;
    map.alt = "Part 3 mind-map: " + r.part3.situation;
    resetChip("part3Countdown", "02:30", 150);

    // Part 4
    var qList = r.part4Questions.map(function (q) { return "<li>" + B1.esc(q) + "</li>"; }).join("");
    B1.$("#part4Script").innerHTML = "<span class='speaker'>Interlocutor:</span> " +
      B1.esc(frame.part4Frame) + "<ul>" + qList + "</ul>";
    resetChip("part4Countdown", "03:00", 180);

    // backup prompts
    var bp = B1.$("#backupPrompts");
    bp.innerHTML = "";
    frame.backupPrompts.forEach(function (p) {
      var btn = B1.el("button", "btn small secondary", "💡 " + B1.esc(p));
      btn.addEventListener("click", function () {
        var b = B1.$("#part2Structure");
        b.classList.remove("hidden");
        b.innerHTML = "<b>Back-up prompt:</b> " + B1.esc(p) +
          "<br><span class='tiny'>In the real test the interlocutor uses these one at a time, in this order, only if you stop early.</span>";
        b.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      bp.appendChild(btn);
    });

    // structure guide toggle
    var structBtn = B1.el("button", "btn small secondary", "📐 Show the 1-minute structure");
    structBtn.addEventListener("click", function () {
      var b = B1.$("#part2Structure");
      if (b.classList.contains("hidden")) {
        b.classList.remove("hidden");
        b.innerHTML = "<b>Fill the minute in this order:</b><ul class='tiny'>" +
          data.part2Structure.map(function (st) {
            return "<li><b>" + B1.esc(st.step) + ":</b> “" + B1.esc(st.say) + "”</li>";
          }).join("") + "</ul>";
        structBtn.textContent = "📐 Hide the 1-minute structure";
      } else {
        b.classList.add("hidden");
        structBtn.textContent = "📐 Show the 1-minute structure";
      }
    });
    bp.appendChild(structBtn);
    B1.$("#part2Structure").classList.add("hidden");
  }

  function resetChip(id, label, secs) {
    var chip = B1.$("#" + id);
    chip.textContent = label;
    chip.className = "chip";
    chip.style.fontVariantNumeric = "tabular-nums";
  }

  function stopTimers() {
    Object.keys(timers).forEach(function (k) { timers[k].stop(); delete timers[k]; });
  }

  function makeChipTimer(chipId, btnId, secs, endMsg) {
    if (timers[chipId]) timers[chipId].stop();
    var chip = B1.$("#" + chipId);
    var t = new B1.Timer({
      seconds: secs,
      onTick: function (left) {
        chip.textContent = t.fmt(left);
        chip.className = "chip " + (left <= 15 ? "warn" : "");
        var btn = B1.$("#" + btnId);
        if (btn) btn.textContent = left > 0 ? "⏸ Pause" : "▶ Restart";
      },
      onEnd: function () {
        chip.textContent = "00:00";
        chip.className = "chip warn";
        var btn = B1.$("#" + btnId);
        if (btn) btn.textContent = "▶ Restart";
        if (endMsg) {
          var b = B1.$("#part2Structure");
          b.classList.remove("hidden");
          b.innerHTML = endMsg;
        }
      }
    });
    timers[chipId] = t;
    var btn = B1.$("#" + btnId);
    btn.textContent = "▶ Start";
    btn.onclick = function () {
      if (t.seconds <= 0) t.reset();
      if (t.running) { t.pause(); btn.textContent = "▶ Resume"; }
      else { t.start(); btn.textContent = "⏸ Pause"; }
    };
  }

  /* ---------- recorder ---------- */
  function initRecorder() {
    var chunks = [], rec = null, blob = null, url = null;
    var playA = null;
    var status = B1.$("#recStatus");
    var bStart = B1.$("#btnRecStart"), bStop = B1.$("#btnRecStop"), bPlay = B1.$("#btnRecPlay"), bDl = B1.$("#btnRecDownload");

    if (!navigator.mediaDevices || !window.MediaRecorder) {
      status.textContent = "Recording is not supported in this browser — practise with the timers and the E1–E6 tally instead.";
      bStart.disabled = bStop.disabled = bPlay.disabled = true;
      return;
    }

    bStart.addEventListener("click", function () {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        chunks = [];
        try { rec = new MediaRecorder(stream); }
        catch (e) { status.textContent = "MediaRecorder error: " + e.message; return; }
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          if (url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(blob);
          if (!playA) { playA = document.createElement("audio"); playA.controls = true; playA.style.width = "100%"; bPlay.parentElement.insertBefore(playA, bPlay.nextSibling); }
          playA.src = url;
          bDl.href = url;
          bDl.classList.remove("hidden");
          status.textContent = "Recorded " + (playA.duration ? "" : "") + "— play back, listen for your E1–E6 patterns, and count them in the tally below. Stays on your device only.";
          stream.getTracks().forEach(function (tr) { tr.stop(); });
        };
        rec.start();
        status.textContent = "● Recording… speak now (your long turn, or a Part 3 discussion answer).";
        bStart.disabled = true; bStop.disabled = false;
      }).catch(function (err) {
        status.textContent = "Microphone blocked (" + err.name + "). Allow mic access in your browser settings to record.";
      });
    });
    bStop.addEventListener("click", function () {
      if (rec && rec.state !== "inactive") rec.stop();
      bStart.disabled = false; bStop.disabled = true;
    });
    bPlay.addEventListener("click", function () {
      if (playA) playA.play().catch(function () {});
    });
  }

  /* ---------- E1–E6 tally ---------- */
  function initTally() {
    renderTally();
    B1.$("#btnTallyReset").addEventListener("click", function () {
      if (!confirm("Reset the E1–E6 tally?")) return;
      B1.progress.tallies = { E1: 0, E2: 0, E3: 0, E4: 0, E5: 0, E6: 0 };
      B1.saveProgress();
      renderTally();
    });
  }

  function renderTally() {
    var t = B1.progress.tallies;
    var host = B1.$("#e6Tally");
    host.innerHTML = "";
    B1.data.exam.e6matrix.forEach(function (e) {
      var btn = B1.el("button");
      btn.innerHTML = "<span class='tcode'>" + e.code + "</span><span class='tcount'>" + (t[e.code] || 0) + "</span><span class='tiny'>" +
        B1.esc(e.title.split("→")[0].trim()) + "</span>";
      btn.title = e.title;
      btn.addEventListener("click", function () {
        t[e.code] = (t[e.code] || 0) + 1;
        B1.saveProgress();
        renderTally();
      });
      host.appendChild(btn);
    });
    var top = B1.$("#tallyTop");
    var arr = Object.keys(t).map(function (k) { return { k: k, n: t[k] || 0 }; }).sort(function (a, b) { return b.n - a.n; });
    if (arr[0] && arr[0].n > 0) {
      top.innerHTML = "Top targets for your next session: " + arr.filter(function (x) { return x.n > 0; }).slice(0, 3)
        .map(function (x) { return "<b>" + x.k + " (" + x.n + ")</b>"; }).join(", ") +
        ". The user's KB rule: correct max 3 per turn — pick the top ones.";
    } else {
      top.innerHTML = "Tap a code each time you hear yourself make that error during playback. Tallies sync with the Home tab via export/import.";
    }
  }

  /* ---------- official videos ---------- */
  function initVideos() {
    var host = B1.$("#officialVideoArea");
    host.innerHTML = "";
    B1.data.speaking_rounds.officialVideos.forEach(function (v, i) {
      var card = B1.el("div", "rescard");
      card.innerHTML = "<div class='rtitle'>🎬 " + B1.esc(v.title) + "</div>" +
        "<p class='tiny muted'>Official Cambridge speaking test — watch with the examiner comments open. Embeds via YouTube (click to load).</p>";
      var btn = B1.el("button", "btn small", "▶ Load video player");
      btn.addEventListener("click", function () {
        var id = v.video.match(/[?&]v=([\w-]{6,})/);
        if (id) {
          card.innerHTML = "<div class='rtitle'>🎬 " + B1.esc(v.title) + "</div>" +
            "<div style='position:relative;padding-top:56.25%'><iframe style='position:absolute;inset:0;width:100%;height:100%' src='https://www.youtube-nocookie.com/embed/" +
            id[1] + "' title='" + B1.esc(v.title) + "' frameborder='0' allow='accelerometer; autoplay; encrypted-media; picture-in-picture' allowfullscreen></iframe></div>" +
            "<div class='btnrow'><a class='btn small secondary' target='_blank' rel='noopener' href='" + v.comments + "'>📄 Examiner comments (PDF) ↗</a></div>";
        }
      });
      card.appendChild(btn);
      var cbtn = B1.el("a", "btn small secondary", "📄 Examiner comments ↗");
      cbtn.href = v.comments; cbtn.target = "_blank"; cbtn.rel = "noopener";
      cbtn.style.margin = "6px 8px 0 0";
      card.appendChild(cbtn);
      host.appendChild(card);
    });
  }

  S.init = function () {
    initRounds();
    makeChipTimer("part2Countdown", "btnPart2Timer", 60, "Time! The interlocutor would say: <b>“Thank you. Can I have the booklet, please?”</b>");
    makeChipTimer("part3Countdown", "btnPart3Timer", 150, null);
    makeChipTimer("part4Countdown", "btnPart4Timer", 180, "Time! The interlocutor would say: <b>“Thank you. That is the end of the test.”</b>");
    initRecorder();
    initTally();
    initVideos();
    renderRound();  // ensure timers bind to current round
  };
})();
