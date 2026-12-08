# FC 27 upgrade audit

## Existing checkout

Audited `57d7b7d` on December 7, 2026. The clean local checkout matched the default `main` branch of [businessfloppa2012-ops/Fifa.io](https://github.com/businessfloppa2012-ops/Fifa.io). `safety/fc27-baseline` preserves that revision. Development branched locally to `upgrade/fc27-3d`. The production URL supplied in the brief could not be verified. The deployed revision and database configuration are unknown.

| Area | Existing implementation |
| --- | --- |
| Toolchain | Node.js 24, npm lockfile, TypeScript type checking and Vite client build. Plain DOM client with Canvas 2D and Web Audio. |
| Match simulation | `src/shared/match.ts` implements a renderer-independent fixed 60 Hz step, a ball with height, friction, bounce and spin, formation AI, scoring, set pieces and match events. |
| Rendering and input | `src/client/render.ts` draws the pitch, pixel sprites, portrait cards and radar. `src/client/game.ts` owns the match screen and interpolation. `src/client/input.ts` binds keyboard, touch and gamepad. |
| Online | `src/server/online.ts` owns server-authoritative matches and sockets. `src/shared/wire.ts` quantizes 15 Hz snapshots. The client estimates local motion and interpolates remote positions. |
| Persistence | `src/server/store.ts` uses libSQL with a local SQLite file for development and external libSQL for production progression. `migrations/001_initial.sql` defines accounts, sessions, card definitions, inventory, squads, coin ledger, matches and achievements. |
| Identity and economy | `src/server/index.ts` implements Express routes and opaque, HttpOnly session cookies. The store hashes passwords with scrypt. Acquisitions use idempotency and a ledger. `src/shared/roster.ts` and `src/shared/economy.ts` define the fictional roster, prices, published odds and objective rules. |
| Assets | Original WebP hero and SVG mark in `public/art`, fonts bundled by npm, sprite portraits drawn in code. `ASSETS.md` records provenance and licenses. |
| Delivery | `render.yaml` defines one free Node service. `.env.example`, README, DEVELOPMENT and CHANGELOG document setup. `tests/*.test.ts` exercise rules and store behavior. `tests/browser.spec.ts` and `playwright.config.ts` cover three browser engines. There is no lint script. |

## Baseline gaps and preservation

The pixel renderer already supports a readable field, mobile controls, radar and an accessible DOM HUD. It has no true player scale, articulated models, 3D stadium depth or broadcast angle. Gameplay already includes movement, stamina, manual tackling, set pieces, keeper saves and a range of ball actions. Dribbling snaps the ball to the player's facing vector each step. Contact separates positions without respecting approach speed or balance. Assisted passes can replace the user's intended direction and goalkeepers track the ball's lateral coordinate. These are fit targets for focused simulation changes.

Ranked and casual queues, private rooms, reconnects, spectators, saved squads and earned progression are existing features. In-memory rooms end on restart. The free service has no persistent local storage. Keep game rules independent of browser rendering and leave the storage schema, active accounts, inventories, Render settings and the baseline branch intact.

The research and local clips guide distant sideline framing, readable spaces between lines, restrained match graphics, turf stripes, and off-balance body language. The supplied game stills and video frames are research references. Fifa.io uses original geometry, kits, stadium signs and presentation. [EA Gameplay Deep Dive](https://www.ea.com/games/ea-sports-fc/fc-27/news/pitch-notes-fc27-gameplay-deep-dive) · [EA v1.3 notes](https://www.ea.com/games/ea-sports-fc/fc-27/news/update-v1-3-pitch-notes)

## Migration order

1. Benchmark the current canvas game and branch from its clean baseline.
2. Add a lazy-loaded Three.js adapter that consumes the existing snapshots. Preserve the 2D adapter and keep a fast switch available.
3. Introduce original GLB players, broadcast cameras and presentation, then measure desktop and mobile emulation.
4. Extend the shared simulation and verify both renderer paths plus server-authoritative regression cases.
5. Consider gallery and additional modes after the core match is validated on real target hardware.
