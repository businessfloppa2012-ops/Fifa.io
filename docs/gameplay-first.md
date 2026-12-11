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

Remaining scope includes Game Plans beyond the current tactic selection, substitutions, training materials, expanded identity art, keeper punch and smother clips, and fuller IFAB infringement and replay coverage. Physical iOS and Android performance and OS-level callouts require hardware testing.

## References

- [EA FC 27 Gameplay Deep Dive](https://www.ea.com/games/ea-sports-fc/fc-27/news/pitch-notes-fc27-gameplay-deep-dive)
- [IFAB Law 14](https://www.theifab.com/laws/latest/the-penalty-kick/)
- [MDN touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action)
- [MDN setPointerCapture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture)
