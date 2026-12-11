# Gameplay and clubhouse revision

The December 10 research revision takes precedence over the older brief where the layouts differ. The live starting build was `e64ebdcf`, with casual online play enabled and the account database and ranked mode disabled. The starting build showed two global navigation menus and five touch action buttons. The stage had no computed text selection suppression. A physical phone callout could not be reproduced in the Windows browser environment.

The supplied SVGs and the design index guided interface placement. The research PDF was reviewed alongside its editable brief and bug report. An earlier December 8 Retro League capture shows the previous dashboard. The FC Mobile and FC 27 full source recordings named in the research were absent from the available folders, so the existing reference pack supplied their sampled frames. The game uses its existing original art and procedural sprites.

## Changes and tests

| Area | Change and coverage |
| --- | --- |
| Clubhouse | Five global tabs, profile avatar, Settings gear, one home feature and two secondary routes. Hub-local navigation retains the previous pages and displays only available online modes. Playwright checks responsive widths and counts the five tabs. |
| Touch and keyboard | Four contextual action slots, scoped browser gesture suppression, pointer cancellation and consistent held-sprint behavior. Goalkeeper and other set-piece controls use their actual match actions. Compact keyboard hints reflect possession and current mappings. |
| Academy and skills | Full Academy, Quick Start and Skip paths reach the one-time starter offer. Guided lessons detect real actions and resume from browser storage. Touch and keyboard assignments share the existing skill catalogue, with a live clip preview. Gamepad keeps its existing right-stick mapping. |
| Keeper contacts | Body volumes can deflect. Active gloves can catch or parry. The simulation sweeps the 3D ball through moving volumes and compares the contact time with the whole-ball boundary. Both goal ends, fast shots, wrong-height and opposite-side dives, out-of-reach shots and late goal-line contacts have fixtures. Local `?keeper=1` displays the simulation volumes, previous sample and ball height. |
| Keeper art and officials | Low, mid and high dives have distinct wind-up, extension and recovery frames. Parry has its own clip. Dive timing and direction travel in the same state used by match rendering. Referee pixels are larger without adding a collision surface. |
| Season | The existing six fixtures retain their schedule and results. Seeded AI difficulty progressively rises on average, and the preview displays the actual tier. A 1,000-seed fixture test verifies repeatability and variation. |
| Opposition AI | Candidates for a pass are checked against visible defenders along the lane. The carrier keeps advancing when there is no reasonable outlet. Across sixty seeded 60-second CPU matches, combined shots averaged 3.50 per match after the change, up from 0.28. Overall pass completion rose from 34% to 88% in those simulations. |
| Progression | Existing storage, pack odds, club currencies, upgrades and reward formula remain compatible. Live club progression still uses browser-local saves. The database-backed path is covered by isolated local tests. |

The first-visit UI now exposes its interactive controls after the capabilities and saved-profile requests settle. A delayed-response regression test caught the navigation race and verifies that first-time club creation works on all three browser engines. The request is time bounded so offline play can remain accessible if service discovery fails.

## Local measurements

- The 20-match simulation benchmark measured 3.56 ms p95 for each batch of match ticks and a mean snapshot size of 1,177 bytes.
- Three contacts in Chromium touch emulation exercised movement, sprint and a charged shot. The shot was cancelled safely. A subsequent sprint stayed down for 10.5 seconds with movement and cleared on release with an empty document selection.
- Twenty synthetic joystick events in Chromium emulation reached the local simulation with a 17.6 ms p95 on the Windows test host. This measures callback-to-simulation time within the browser, with hardware touch latency outside the measurement.
- In a brief Practice Arena run, Chromium averaged 60.0 FPS on desktop, 60.1 in phone emulation and 60.0 in tablet emulation. Windows WebKit averaged 40.7 FPS on desktop, 58.8 in phone emulation and 33.2 in tablet emulation. These are single-host samples with low graphics, and hardware performance remains unverified.
- The asset verifier found 24 illustrated identities using 72 atlases with 336 source poses, and 260 existing procedural identities. The new keeper clips use the procedural sprite renderer.

## Live release

Render deployed commit `1ab22daa7349dda33abe9e7ec5ef1dc4e7163522` on December 10, 2026 local time. The public health endpoint reported that build, the versioned bundle returned immutable cache headers, and filtered application logs showed no error entries during the smoke tests.

The production build passed 42 unit checks and 32 Playwright checks across Chromium, Firefox and WebKit. Another 28 cases were skipped by their existing browser-specific markers.

Independent public browser checks reached full time in a private match with the same 0–0 score on both clients. A second scenario used an isolated local club to claim the starter squad, finish a club match, claim a voucher, open a draft and a coin pack, and verify persistence after reload. A third scenario charged a penalty and verified that the event appeared in the match timeline. WebKit phone layout stayed within its 390 CSS pixel viewport.

The workspace output folder `gameplay-review` includes before and after home captures, phone home, native-emulated touch, live match, penalty, and a local keeper practice clip. Live cloud saves and ranked matchmaking remain disabled. No release-time database migration was needed.

The [squad management revision](squad-management.md) follows this release. Expanded identity art, keeper punch and smother clips, and fuller IFAB infringement and replay coverage remain open. Physical iOS and Android performance and OS-level callouts require hardware testing.

## References

- [EA FC 27 Gameplay Deep Dive](https://www.ea.com/games/ea-sports-fc/fc-27/news/pitch-notes-fc27-gameplay-deep-dive)
- [IFAB Law 14](https://www.theifab.com/laws/latest/the-penalty-kick/)
- [MDN touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action)
- [MDN setPointerCapture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture)
