# B1 Preliminary Hub — Mobile & PC Interactive Exam Trainer

**Live app:** <https://dictationb1.github.io/b1-preliminary-hub/>

An original, self-contained static web app for preparing **Cambridge English: B1 Preliminary for Schools** in the **revised 2020+ format** — built mobile-first (360–430px phones) and identical on desktop, installable as a PWA ("Add to Home Screen"), with zero build step and zero tracking.

## What's inside (6 tabs)

| Tab | Features |
|---|---|
| **Home** | Accurate 2020+ blueprint of all 4 papers, 90→45 min reading-speed tracker with session log, score history, E1–E6 watch-list summary, JSON export/import for Phone ⇄ PC sync |
| **Reading Lab** | 45:00 sprint timer with the strict pace gates **04 / 11 / 19 / 25 / 31 / 39 min** (mark each part done; on-time/behind feedback), auto-graded /32 answer grid for both official Cambridge sample tests (keys verified against the official mark schemes), and **6 original interactive mock rounds** (1 full 32-Q test + part drills, E1–E6-targeted cloze) |
| **Writing Studio** | 45:00 timer with the official 22+23 split (auto prompt at 22:00), live word counter with the 85–115 optimal zone, the 4-note email checklist, original task prompts, and the **live JavaScript E1–E6 error scanner** |
| **Listening Studio** | Sticky audio dock (play your official MP3 from the device or any URL while scrolling), 30:00 paper timer + **6-minute transfer timer**, answer sheet whose answers **persist across part-tab switches** (the classic wipe-bug is designed out), auto-grading **/25 including Cambridge's accepted misspellings**, and a part-by-part launcher (P1 / P2 / P3 gap-fill / P4 / full tests) |
| **Speaking Visual Studio** | 8 original practice rounds — each with a Part 2 photo-style SVG scene + Part 3 mind-map SVG, official interlocutor frames and the 3 official back-up prompts, 1:00 / 2:30 / 3:00 part timers, mobile-safe voice recorder, **E1–E6 self-tally counters**, and the 4 official Cambridge speaking test videos paired with their examiner-comments PDFs |
| **Vault** | Zero-download **inline PDF.js viewer** (local files + modal viewer with page jump / zoom / fit-width), the **Google Drive inline reader** ("My Drive Vault": paste any Drive URL → file ID auto-extracted → inline preview, localStorage + JSON export/import), the official PDF library, and the live-verified resource hub |

`AI_AGENT_MASTER_BRAIN.md` (repo root, ~204 KB) is the single-file brain: the full blueprint, E1–E6 matrix, official answer keys, all mock content, all verified URLs and the complete coaching knowledge base — upload it to any AI chat agent to get an examiner/coach with zero extra context.

## Exam format authority

Everything (timers, graders, part counts) follows the **2020 revised format**: Reading 45 min/6 parts/32 questions (incl. Part 4 gapped text, Part 5 MC cloze, Part 6 open cloze) · Writing 45 min/2 parts (~100 words) · Listening ~30 min + 6 min transfer/4 parts/25 questions (audio played twice) · Speaking 10–12 min (pair) / 15–17 min (trio)/4 parts. No pre-2020 90-minute combined PET material is used anywhere.

## Copyright & content policy (important)

- **No Cambridge PDFs or MP3s are committed to this public repo.** Cambridge's sample tests, handbooks, keys, tapescripts and audio are *freely downloadable from cambridgeenglish.org* but are not licensed for redistribution. The app therefore **links every official file to its official page** (all live-verified) and gives you two inline-reading routes that stay on your device: the PDF.js local-file viewer and the Google Drive reader. Answer keys are embedded as factual data so the auto-grader works offline.
- **No pirated commercial books.** There are no links to FMHY or other pirate-library indexes for commercial titles (Cambridge *Trainer/Compact/Complete/Exam Booster*, Global ELT *Simply/Succeed/Smart Skills*). Instead the hub links the publishers' own free audio/download pages, the official Cambridge catalogue, and library/second-hand routes. Linking pirated copies would put this repo (and the account) at DMCA risk.
- **All code, mock questions, and SVG artwork in this repo are original.** The learner-provided coaching knowledge base (Appendix of the brain file) is included as user-supplied material.

## Link verification log (2026-12-02)

Verified by automated HTTP check + content spot-check from the build sandbox:

- **Cambridge official:** 30+ URLs alive — both sample-test ZIPs (565480 Schools / 504344 adult), both handbooks, vocabulary list, score-conversion table, writing/speaking assessment guides, developing-reading/listening guides, 4 self-access plans, examiner-comments PDFs, tapescripts and answer keys (697386–697392), preparation hub, Mock Test Toolkit, Write & Improve. All four official speaking videos confirmed via YouTube oEmbed (HTTP 200).
- **Interactive practice:** engxam per-part trainers (Reading P1–P6, Listening P1–P4, Speaking), engexam.info (10 full Reading + 10 full Listening tests), examenglish.com, test-english.com, flo-joe.co.uk, breakoutenglish.com — all alive and 2020-format.
- **Global ELT:** official site and B1 downloads page are live but **bot-walled** to automated checks (marked "open in browser" in the app); Global ELT Digital course platform and the official YouTube audio playlist (PET2020 — Simply PET) verified live; SoundCloud playlist confirmed via search. Succeed in B1 ISBN 9781781646557.

### Excluded / blocked — documented transparently

| Item | Status | Reason |
|---|---|---|
| `l.ead.me/bb5iKD`, `/bb5iJt`, `/bb5iKb`, `/bb5iKv` | blocked | The l.ead.me CDN (CloudFront) refuses requests from the build sandbox ("request could not be satisfied" — region/IP block). These are Global ELT marketing short links used in their YouTube descriptions; they should resolve in a normal browser, but they could NOT be live-verified here, so they are not part of the app's verified card list (they are documented in the app's "Blocked / excluded" section). |
| `ceq.inspera.com` player deep links | browser-only | The six official digital sample tests are published on the Cambridge preparation hub; the Inspera player needs a normal browser session. Launch them from the hub page. |
| `cambridge.org/testandtrain` | listed | Cambridge's site blocks automated checks (503 to bots); the link is the official one. PAID platform. |
| FMHY / pirate-book directories | excluded by policy | See the copyright section above. |

**Audio dedup finding (verified):** the handbook audio MP3 (709695) is a near-duplicate of the Schools sample-test ZIP audio (same test content, ~3 s encode difference, unique hashes) — keep only the ZIP version. The adult ZIP audio is a genuinely distinct second test.

## Repo structure

```
.nojekyll                  GitHub Pages marker
index.html                 app shell — 6 tabs + modals
manifest.json              PWA manifest
css/style.css              mobile-first responsive stylesheet
js/                        app, timer, scanner, reading, writing, listening, speaking, vault
data/                      exam_data, reading_mocks, resources, speaking_rounds, drive_links
assets/visuals/            16 original SVG speaking visuals (8 photo scenes + 8 mind-maps)
assets/icons/              original PWA icons
AI_AGENT_MASTER_BRAIN.md   the single-file AI knowledge base (~204 KB)
```

## Run it locally

```bash
git clone https://github.com/dictationb1/b1-preliminary-hub.git
cd b1-preliminary-hub
python3 -m http.server 8080     # any static server; opening via file:// blocks data loading
# open http://localhost:8080
```

## QA performed before every push

`node --check` on all JS · JSON validation · relative-path integrity check · zero duplicate file hashes · max file size < 45 MB · token-leak grep (zero matches) · placeholder scan · headless-browser functional tests at 390×844 and 1280×800: all 6 tabs, auto-fill + grading (Reading 32/32, Listening 25/25 across part-tab switches with misspelling acceptance), E1–E6 scanner hit test, Drive ID extraction, PDF.js render, MP3 loading, zero console errors, zero horizontal overflow.

---

*This project is a personal learning tool. It is not affiliated with or endorsed by Cambridge Assessment English. “Cambridge English”, “B1 Preliminary” and related marks belong to their owners.*
