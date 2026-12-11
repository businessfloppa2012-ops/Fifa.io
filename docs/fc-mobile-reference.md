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
