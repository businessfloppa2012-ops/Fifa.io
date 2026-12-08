# Broadcast upgrade verification

The baseline revision is `57d7b7d`. Baseline build, TypeScript checks and 10 unit/integration tests passed. The baseline browser suite had 15 passes, 5 skips and one failure. Its club-reward case drove in two straight directions and sometimes failed the live server's existing activity threshold. The updated test exercises several lanes across the pitch. The eligibility rule and reward storage were preserved.

The original video recordings supplied examples of field scale, camera angle, shadows and the writable space around the ball. All three recordings and five stills were sampled locally. Screenshots and gameplay examples used for the release show Fifa.io itself. The QA-only offline goal was triggered in a local fixture to reproduce a goal, replay, Skip and a 1–0 full-time screen. No online outcomes were injected.

## Reproducible checks

The final build passed 15 unit and integration tests and 17 Playwright tests in Chromium, Firefox and WebKit. Seven Playwright project cases were skipped, covering Firefox touch emulation and checks intentionally run once in Chromium. Browser checks verified touch input, portrait and landscape layouts, a full server-authoritative match with saved rewards, private online reconnection and WebGL failure fallback. The production dependency audit reported zero known vulnerabilities.

- `npm run build` type-checks and builds the Vite app.
- `npm test` exercises deterministic rules, ball contact, inertia, raw pass direction, keeper saves, serialization, purchases and persistence.
- `npm run test:e2e` covers desktop browser engines, phone and tablet layouts, simultaneous joystick and shot input, graphics fallback, reconnects, spectating, public queue and server match rewards.
- `npm run bench -- 20` measures 20 simultaneous AI matches and snapshot sizes on the local machine.
- With the server running, `node scripts/profile-renderers.mjs` profiles the supported visual paths and stores captured images in the ignored `test-results/profile` directory.

## Scope and rollback

The project remains on `upgrade/fc27-3d`. `safety/fc27-baseline` points at the old build. Production was not deployed. The supplied service URL did not respond during the audit. The Render config and database schema match the baseline. No accounts, squads, wallet balances or inventories required a migration.

The next meaningful targets are a real-device pass on Android Chrome and iOS Safari, profiled hardware WebGL, better feet and ball contact on the rig, richer keepers and set pieces, and more contextual attacking runs. The proposed collection gallery, branching upgrades, street modes and career are outside this upgrade milestone.
