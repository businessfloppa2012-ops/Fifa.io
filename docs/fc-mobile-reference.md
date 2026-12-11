# FC Mobile reference notes

The two supplied prompt copies match. The supplied reference archive includes the original Retro League mockups and selected stills with timestamps. Neither MP4 named in the brief was found in Downloads, Videos or the Codex workspace. Motion, gesture timing, prices and ratings in the recording remain unverified.

| Supplied frame | Visible layout | Retro League implementation |
| --- | --- | --- |
| 0:30–2:50 | A drill appears before the full match interface, followed by a reward screen. | Four short practices detect movement, sprinting, a completed pass and a goal. The progress is browser-local. The Starter Squad Pack is a separate one-time grant. |
| 4:00 | Buttons sit around a clear central field, with the score near a corner. | Keep the existing two-side Canvas match and move the mobile scoreboard to the top left. Keep controls on their current independent touch pointers. |
| 10:00 | Progress steps above mission rows with a reward at the side. | Seven Kickoff milestones, actual Go and Claim actions and a chapter reward. |
| 10:15 | A large feature sits beside a promotional tile and smaller shortcuts. | Keep the original Retro League art and give Drafts, My Squad and Kickoff Missions a place beside the feature. Five fixed tabs work across the clubhouse. |
| 10:45 | The draft has a category rail, featured cards and pool actions. | Three original draft pools show the exact odds, candidates and guarantee counters. |
| 11:30–11:45 | Training and Rank Up are separate actions. | Keep match XP and attribute spending. Preview a separate guaranteed rank upgrade with its exact cost and effect. |
| 12:30 | The formation editor shows a bench beneath the pitch. | Show owned reserve cards below the existing formation editor. |

The older official [mobile controls guide](https://www.ea.com/inside-ea/news/gameplay-guide) provides historical gesture context. [Introducing Drafts](https://forums.ea.com/blog/ea-sports-fc-mobile-game-info-hub-en/introducing-drafts/13247064) explains the publisher’s pool and pity-counter concepts. Retro League sets its own odds, earnable currency and balances. The references stay outside the runtime.

## Progression and verification

The additive migrations create kickoff and rank tables. Existing user inventory and balances are preserved. Server claims use authenticated account data, unique transaction identifiers and recorded match results. The production account database capability was disabled when starting these changes. Browser clubs use browser storage, so their progress stays on that device.

Key coverage still open includes multi-squad Game Plans, substitutions and role editing, training materials and individual duplicate-card upgrades, expanded player art and the remaining rule cases from MATCH_RULES.md.

## December 10 release verification

Render release `e64ebdcf28942815beb9d9e5d55bdb557dc823d8` reported healthy with the expected immutable client bundle. Private online play was available. Cloud club saves and ranked matchmaking were disabled. The database-backed flow was exercised locally with libSQL, including reopening a migrated existing club.

| Check | Observed result |
| --- | --- |
| Build and automated checks | TypeScript and Vite build passed. All 37 unit checks and 29 Playwright cases passed. Another 25 Playwright cases were skipped by their browser-specific markers. |
| Public club | A zero-card browser club claimed 14 players, finished a match, claimed a voucher, opened a draft and a regular pack, and retained the wallet after reload. The same scenario also completed a local rematch and received a second reward. |
| Public private match | Two browser contexts sent independent movement inputs and reported the same full-time score, 0–0. |
| Artwork inventory | The verifier found 24 illustrated footballers, 72 gameplay atlases and 336 source poses. Another 260 existing identities use procedural art. This release reused the existing footballer art. |
| Simulation | 20 simulated matches measured 1.92 ms p95 per benchmark sample and 1,148 bytes per mean snapshot. |
| Desktop and mobile settings | Tests exercised the independent PC, touch phone and touch tablet graphics settings. Both desktop and mobile expose 30 and 60 FPS targets. |
| Rendering | Chromium practice samples reached 59.7–60.1 FPS on the Windows host. WebKit phone emulation varied from about 28 to 47 FPS with a 60 target, and tablet emulation varied from about 15 to 33 FPS. A phone sample with a 30 target measured 29.6 FPS. Physical phones and tablets remain unverified. |

The workspace's `fc-mobile-review` output includes a phone missions capture, Draft Hub and walkout captures, a live match and final score capture, and Chromium and WebKit graphics samples.
