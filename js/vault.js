/* Vault: PDF.js inline viewer (zero-download on tap), the Google Drive inline reader
   with localStorage + JSON export/import, and the live-verified resource hub. */
(function () {
  "use strict";
  var B1 = window.B1;
  var V = (B1.vault = {});

  var PDFJS_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.min.js";
  var PDFJS_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.worker.min.js";
  var pdfjsReady = null;
  var doc = null, pageNum = 1, zoom = 1.0, fitWidth = true, source = null; // source: {kind:'file'|'url', name, url}

  /* ---------- PDF.js loading (lazy, with fallback message) ---------- */
  function loadPdfJs() {
    if (pdfjsReady) return pdfjsReady;
    pdfjsReady = new Promise(function (resolve, reject) {
      if (window.pdfjsLib) return resolve(window.pdfjsLib);
      var s = document.createElement("script");
      s.src = PDFJS_URL;
      s.onload = function () {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
          resolve(window.pdfjsLib);
        } else reject(new Error("PDF.js did not initialise"));
      };
      s.onerror = function () { reject(new Error("Could not load PDF.js from the CDN (offline?)")); };
      document.head.appendChild(s);
    });
    return pdfjsReady;
  }

  function openPdfSource(src) {
    source = src;
    B1.$("#pdfModalTitle").textContent = src.name || "PDF viewer";
    var modal = B1.$("#pdfModal");
    modal.classList.add("open");
    B1.$("#pdfFallback").classList.add("hidden");
    B1.$("#pdfCanvas").classList.remove("hidden");
    B1.$("#pdfCanvas").getContext("2d").clearRect(0, 0, 10, 10);
    B1.$("#pdfPageTotal").textContent = "…";
    pageNum = 1;
    var dl = B1.$("#pdfDownload");
    dl.classList.toggle("hidden", !src.url);
    if (src.url) { dl.href = src.url; dl.setAttribute("download", src.name || "document.pdf"); }

    loadPdfJs().then(function (lib) {
      if (src.kind === "file") {
        var r = new FileReader();
        r.onload = function () { lib.getDocument({ data: r.result }).promise.then(setDoc, pdfFail); };
        r.readAsArrayBuffer(src.file);
      } else {
        lib.getDocument({ url: src.url }).promise.then(setDoc, pdfFail);
      }
    }).catch(pdfFail);
  }

  function pdfFail(err) {
    B1.$("#pdfCanvas").classList.add("hidden");
    var f = B1.$("#pdfFallback");
    f.classList.remove("hidden");
    f.innerHTML = "<b>Could not render this PDF inline.</b><br>" + B1.esc(String(err && err.message || err)) +
      "<br><br>External PDFs can be blocked by the source site's security policy (CORS). " +
      (source && source.url ? "Use the <b>Download</b> button or open <a style='color:#ffd75e' target='_blank' rel='noopener' href='" + B1.esc(source.url) + "'>the original page ↗</a>, then open your saved copy here via “Open a PDF from this device”." :
      "Try opening the file again, or check your connection.");
  }

  function setDoc(d) {
    doc = d;
    B1.$("#pdfPageTotal").textContent = String(doc.numPages);
    B1.$("#pdfPageInput").max = doc.numPages;
    renderPage();
  }

  function renderPage() {
    if (!doc) return;
    var canvas = B1.$("#pdfCanvas");
    var avail = Math.max(280, B1.$("#pdfModal").clientWidth - 24);
    var scale = fitWidth ? (avail / 612) * zoom : zoom * 1.25;
    doc.getPage(Math.min(pageNum, doc.numPages)).then(function (page) {
      var vp = page.getViewport({ scale: scale });
      var dpr = window.devicePixelRatio || 1;
      canvas.width = vp.width * dpr;
      canvas.height = vp.height * dpr;
      canvas.style.width = Math.min(vp.width, avail) + "px";
      canvas.style.height = "auto";
      page.render({ canvasContext: canvas.getContext("2d"), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
      B1.$("#pdfPageInput").value = String(pageNum);
    });
  }

  function initPdfViewer() {
    B1.$("#pdfClose").addEventListener("click", function () { B1.$("#pdfModal").classList.remove("open"); });
    B1.$("#pdfPrev").addEventListener("click", function () { if (doc && pageNum > 1) { pageNum--; renderPage(); } });
    B1.$("#pdfNext").addEventListener("click", function () { if (doc && pageNum < doc.numPages) { pageNum++; renderPage(); } });
    B1.$("#pdfPageInput").addEventListener("change", function () {
      var v = +B1.$("#pdfPageInput").value;
      if (doc && v >= 1 && v <= doc.numPages) { pageNum = v; renderPage(); }
    });
    B1.$("#pdfZoomIn").addEventListener("click", function () { zoom = Math.min(3, zoom + 0.2); fitWidth = true; renderPage(); });
    B1.$("#pdfZoomOut").addEventListener("click", function () { zoom = Math.max(0.5, zoom - 0.2); fitWidth = true; renderPage(); });
    B1.$("#pdfZoomFit").addEventListener("click", function () { zoom = 1.0; fitWidth = true; renderPage(); });
    B1.$("#pdfZoomLabel").textContent = "Fit 100%";
    window.addEventListener("resize", function () { if (B1.$("#pdfModal").classList.contains("open")) renderPage(); });
    B1.$("#pdfLocalInput").addEventListener("change", function () {
      var f = B1.$("#pdfLocalInput").files[0];
      if (f) openPdfSource({ kind: "file", file: f, name: f.name, url: null });
    });
    document.addEventListener("keydown", function (e) {
      if (!B1.$("#pdfModal").classList.contains("open")) return;
      if (e.key === "Escape") B1.$("#pdfModal").classList.remove("open");
      if (e.key === "ArrowRight") B1.$("#pdfNext").click();
      if (e.key === "ArrowLeft") B1.$("#pdfPrev").click();
    });
  }

  /* ---------- PDF library (official, live-verified) ---------- */
  var libFilter = "All";
  function initLibrary() {
    var cats = {};
    B1.data.resources.groups.forEach(function (g) { g.items.forEach(function (x) { if (x.kind === "pdf") cats[g.id] = true; }); });
    var host = B1.$("#vaultFilter");
    var opts = ["All"].concat(Object.keys(cats));
    host.innerHTML = opts.map(function (c) {
      return "<button data-cat='" + c + "'" + (c === "All" ? " class='active'" : "") + ">" + catLabel(c) + "</button>";
    }).join("");
    B1.$$("#vaultFilter button").forEach(function (b) {
      b.addEventListener("click", function () {
        libFilter = b.dataset.cat;
        B1.$$("#vaultFilter button").forEach(function (x) { x.classList.toggle("active", x === b); });
        renderLibrary();
      });
    });
    renderLibrary();
    B1.$("#vaultVerifiedDate").textContent = B1.data.resources.lastVerified;
  }

  function catLabel(id) {
    var m = {
      "All": "All PDFs", "official-core": "Official core", "official-skills": "Skills guides & keys",
      "speaking-videos": "Examiner comments", "globalelt": "Global ELT"
    };
    return m[id] || id;
  }

  function renderLibrary() {
    var host = B1.$("#vaultLibrary");
    host.innerHTML = "";
    B1.data.resources.groups.forEach(function (g) {
      g.items.forEach(function (x) {
        if (x.kind !== "pdf") return;
        if (libFilter !== "All" && g.id !== libFilter) return;
        var card = B1.el("div", "rescard");
        card.innerHTML = "<div class='rtitle'>" + B1.esc(x.title) + "</div>" +
          "<div class='chips'>" + x.parts.map(function (p) { return "<span class='chip parts'>" + B1.esc(p) + "</span>"; }).join("") +
          "<span class='chip ok'>2020+ FORMAT</span><span class='chip date'>Verified: " + B1.esc(B1.data.resources.lastVerified) + "</span></div>" +
          "<p class='tiny muted'>" + B1.esc(x.desc) + "</p>" +
          "<p class='tiny muted'>Inline rendering of files on other sites is blocked by their security policy (CORS) — open the official page, or save the PDF and use “Open a PDF from this device” to read it here.</p>";
        var row = B1.el("div", "btnrow");
        var open = B1.el("a", "btn small", "📄 Open official PDF ↗");
        open.href = x.url; open.target = "_blank"; open.rel = "noopener";
        row.appendChild(open);
        card.appendChild(row);
        host.appendChild(card);
      });
    });
  }

  /* ---------- Drive reader ---------- */
  function driveId(url) {
    var m = String(url).match(/drive\.google\.com\/file\/d\/([-\w]{20,})/) ||
            String(url).match(/[?&]id=([-\w]{20,})/) ||
            String(url).match(/drive\.google\.com\/open\?id=([-\w]{20,})/);
    return m ? m[1] : null;
  }

  function renderDriveList() {
    var host = B1.$("#driveList");
    var links = B1.progress.driveLinks;
    host.innerHTML = "";
    if (!links.length) {
      host.innerHTML = "<p class='muted tiny'>No Drive links saved yet. Paste any Drive file link above — your own PDFs, book scans in YOUR Drive, teacher-shared papers — and read them inline. Add “My Drive” links on your phone, export the JSON, import on your PC.</p>";
    }
    links.forEach(function (l, i) {
      var it = B1.el("div", "ditem");
      it.innerHTML = "<span class='dtitle'>" + B1.esc(l.title) + "</span><span class='dcat'>" + B1.esc(l.category) + "</span>";
      var open = B1.el("button", "btn small", "📖 Open");
      open.addEventListener("click", function () { openDrive(l); });
      var del = B1.el("button", "btn small danger", "🗑");
      del.setAttribute("aria-label", "Remove " + l.title);
      del.addEventListener("click", function () {
        if (!confirm("Remove “" + l.title + "”?")) return;
        B1.progress.driveLinks.splice(i, 1);
        B1.saveProgress();
        renderDriveList();
      });
      it.appendChild(open); it.appendChild(del);
      host.appendChild(it);
    });
  }

  function openDrive(l) {
    B1.$("#driveModalTitle").textContent = l.title + " — Drive preview";
    B1.$("#driveFrame").src = "https://drive.google.com/file/d/" + l.id + "/preview";
    B1.$("#driveModal").classList.add("open");
  }

  function initDrive() {
    B1.$("#driveClose").addEventListener("click", function () {
      B1.$("#driveModal").classList.remove("open");
      B1.$("#driveFrame").src = "about:blank";
    });
    B1.$("#btnDriveAdd").addEventListener("click", function () {
      var url = B1.$("#driveUrlInput").value.trim();
      var id = driveId(url);
      if (!id) { alert("That does not look like a Google Drive link. Paste a link like https://drive.google.com/file/d/FILE_ID/view (or …open?id=FILE_ID)."); return; }
      var title = B1.$("#driveTitleInput").value.trim() || ("Drive file " + id.slice(0, 8) + "…");
      var category = B1.$("#driveCategoryInput").value;
      if (B1.progress.driveLinks.some(function (l) { return l.id === id; })) {
        alert("This file is already in your Drive Vault."); return;
      }
      var l = { id: id, title: title, category: category, added: B1.today() };
      B1.progress.driveLinks.push(l);
      B1.saveProgress();
      B1.$("#driveUrlInput").value = ""; B1.$("#driveTitleInput").value = "";
      renderDriveList();
      openDrive(l);
    });
    B1.$("#btnDriveExport").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify({ app: "b1-preliminary-hub", driveLinks: B1.progress.driveLinks }, null, 1)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "b1hub-drive-links-" + B1.today() + ".json";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    });
    B1.$("#fileDriveImport").addEventListener("change", function () {
      var f = B1.$("#fileDriveImport").files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var d = JSON.parse(r.result);
          var links = d.driveLinks || d.progress && d.progress.driveLinks || [];
          var added = 0;
          links.forEach(function (l) {
            if (l && l.id && !B1.progress.driveLinks.some(function (x) { return x.id === l.id; })) {
              B1.progress.driveLinks.push(l); added++;
            }
          });
          B1.saveProgress();
          renderDriveList();
          alert("Imported " + added + " new Drive link" + (added === 1 ? "" : "s") + ".");
        } catch (e) { alert("Could not read that JSON: " + e.message); }
      };
      r.readAsText(f);
    });
    renderDriveList();
  }

  /* ---------- resource hub ---------- */
  var resFilter = "All";
  var FILTERS = [
    { id: "All", label: "All" },
    { id: "official-core", label: "Cambridge core" },
    { id: "official-skills", label: "Skills & keys" },
    { id: "official-digital", label: "Digital tools" },
    { id: "speaking-videos", label: "Videos" },
    { id: "interactive-reading", label: "Reading P1–6" },
    { id: "interactive-listening", label: "Listening P1–4" },
    { id: "interactive-speaking", label: "Speaking & Writing" },
    { id: "globalelt", label: "Global ELT" },
    { id: "books-legal", label: "Books (legal)" },
    { id: "blocked-excluded", label: "Blocked / excluded" }
  ];

  function initResources() {
    var host = B1.$("#resFilter");
    host.innerHTML = FILTERS.map(function (f) {
      return "<button data-f='" + f.id + "'" + (f.id === "All" ? " class='active'" : "") + ">" + f.label + "</button>";
    }).join("");
    B1.$$("#resFilter button").forEach(function (b) {
      b.addEventListener("click", function () {
        resFilter = b.dataset.f;
        B1.$$("#resFilter button").forEach(function (x) { x.classList.toggle("active", x === b); });
        renderResources();
      });
    });
    renderResources();
  }

  function renderResources() {
    var host = B1.$("#resList");
    host.innerHTML = "";
    B1.data.resources.groups.forEach(function (g) {
      if (resFilter !== "All" && g.id !== resFilter) return;
      var h = B1.el("h3", null, B1.esc(g.title));
      h.style.margin = "18px 0 6px";
      host.appendChild(h);
      g.items.forEach(function (x) {
        var card = B1.el("div", "rescard");
        var status = x.status === "verified" ? "<span class='chip ok'>VERIFIED</span>" :
          x.status === "verified-hub" ? "<span class='chip ok'>VERIFIED (hub)</span>" :
          x.status === "browser-only" ? "<span class='chip warn'>OPEN IN BROWSER</span>" :
          x.status === "blocked-from-sandbox" ? "<span class='chip warn'>BLOCKED FROM SANDBOX</span>" :
          x.status === "excluded-by-policy" ? "<span class='chip warn'>EXCLUDED BY POLICY</span>" :
          x.status === "listed" ? "<span class='chip warn'>LISTED (bot-blocked)</span>" : "";
        var paid = x.paid === true ? "<span class='chip paid'>PAID</span>" :
                   x.paid === "partial" ? "<span class='chip paid'>PARTLY FREE</span>" : "<span class='chip'>FREE</span>";
        var parts = (x.parts || []).map(function (p) { return "<span class='chip parts'>" + B1.esc(p) + "</span>"; }).join("");
        card.innerHTML = "<div class='rtitle'>" + B1.esc(x.title) + "</div>" +
          "<div class='chips'>" + status + paid + parts + "<span class='chip date'>Last checked: " + B1.esc(B1.data.resources.lastVerified) + "</span></div>" +
          "<p class='tiny muted'>" + B1.esc(x.desc) + "</p>" +
          (x.url ? "<a class='link' target='_blank' rel='noopener' href='" + B1.esc(x.url) + "'>" + B1.esc(x.url) + " ↗</a>" : "") +
          (x.note ? "<p class='tiny muted'>ℹ️ " + B1.esc(x.note) + "</p>" : "");
        host.appendChild(card);
      });
    });
  }

  V.renderDriveList = renderDriveList;
  V.init = function () {
    initPdfViewer();
    initLibrary();
    initDrive();
    initResources();
  };
})();
