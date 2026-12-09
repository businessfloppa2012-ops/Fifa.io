# Retro League redesign report

## Existing project and compatibility

Work took place in the existing Fifa.io repository. The local starting commit was `c9f0d21` on `upgrade/next-generation-football`, with a clean working tree. GitHub `main` and the live Render `/health` both identified `57d7b7d` before the upgrade. The existing service links `main` and automatically deploys commits. `safety/pre-retro-league` preserves the previous local 3D source and all its assets.

The old rendering paths, Blender export tooling, Three.js, associated type dependency and public GLB files were removed from the active tree after the 2D replacement built. Render configuration and SQL migrations are unchanged. Card IDs, wallet, purchases, session keys, settings keys, Socket.IO rooms and existing player data remain compatible. The package and product were rebranded while keeping the existing repository and URL. Local season progress uses a separate browser save. The baseline public service reported its database disabled, so account persistence was exercised in an isolated libSQL database, and live persistence was not assumed.

The baseline build passed 19 unit tests and 19 browser cases, with 11 browser project skips. Baseline home and practice were captured before the change.

## What's playable

- The home hub, six-fixture season, standings, roster, scouting, player detail, formation board, match preview and front office are wired into the existing application. Northstar's league fixtures award season-only funds. The medical centre adjusts recovery and the training ground adjusts morale. Fixtures advance only at full-time, and a second tab cannot record the same fixture twice from a stale match if its result is already saved.
- All existing full matches, practice drills, online rooms, local multiplayer, and card purchases still use the existing rules and accounts. The new renderer draws the match from game state. A single appended animation ID distinguishes standing tackles from passes.
- Original outfield and goalkeeper frames cover movement, pass, shot, ball roll, heel-to-heel, rainbow flick, header, volley, bicycle, tackles, catches, dives, recovery and celebration. Higher-resolution art and portraits were completed for four existing fictional footballers. Other players use reusable match shapes with individual palette and appearance data.
- A dotted guide displays the player's input direction while charging. The segmented power meter uses simulation power. Keyboard, controller and touch bindings remain, as do separate desktop and mobile 30/60 FPS caps and raster-quality settings.
- Offline goals still store real match states and can be watched, skipped and replayed from the pause menu. The scorer overlay and final score read match events. A local goal-line fixture checks the real simulation crossing and its UI sequence.

## Performance and verification

`npm run build` succeeded. `npm test` passed 22 tests. `npm run test:e2e` passed 20 browser cases with 13 project-specific skips. The final `npm run bench` measured a 1.01 ms p95 server step across 20 matches and 1,104-byte mean snapshots.

`node scripts/profile-renderers.mjs` counts completed Canvas draws during 4.2 seconds of steering on Windows. These are local desktop browser and device layout emulations.

| Browser | Desktop | Phone | Tablet |
| --- | ---: | ---: | ---: |
| Chromium mean FPS | 60.1 | 60.2 | 59.9 |
| Chromium p95 ms | 18.1 | 17.8 | 17.9 |
| WebKit mean FPS | 38.4 | 46.4 | 28.9 |
| WebKit p95 ms | 35 | 31 | 49 |

The prior Windows WebKit moving samples were 8.6 and 7.3 FPS in phone and tablet layouts. Physical iPhone and iPad measurements remain open. An image of the live layout cannot establish device performance. Desktop and touch settings, 2D operation with WebGL disabled, full local season fixtures, server-run club rewards, roster persistence, spectating and reconnection are exercised in Playwright.

## Scope remaining

The supplied images informed sprite readability and the compact season and roster layouts. The linked video's title and listing were accessible. The full video was not reviewed. [The Beginning of Retro Bowl](https://www.youtube.com/watch?v=Lv5DRKqheDQ)

The first showcase batch uses existing fictional players. The existing named practice profiles are restricted to loopback use. The requested licensed real-world collection, distinct historical editions, additional full-body artwork, signature celebrations for specific players, multi-angle online replays and fuller stadium cutscenes remain open. See [the art source notes](../ASSETS.md).

## Deployment

The local redesign commit is `b7745f4`. The release commit `4de16e90` has the same tree and the former production commit as its parent, keeping the retired local art history outside production. GitHub advanced `main` by fast-forward. Render marked `4de16e90` live and `/health` and `/api/capabilities` returned that revision. A browser loaded the homepage, the new showcase and a charged shot without errors, then two isolated browser sessions joined a private match and reconnected. The service continues to report progression and ranked play disabled. Its database configuration was preserved. [Live Retro League](https://fifa-io.onrender.com/)
