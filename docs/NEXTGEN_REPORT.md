# Next-generation build report

## Playable changes

The default match uses Authentic movement and a six-minute total match duration. Competitive increases response and tempo, and Arcade is fastest. Standard offline and private options span 30 seconds to 20 minutes. Ranked Rivals uses Competitive with Semi assistance. The fixed 60 Hz simulation governs movement and ball contact independently of the renderer. Acceleration, braking, stamina, touch distance, changes of direction and shoulder contact now matter when carrying the ball. AI difficulty changes pressure and decision timing. It does not raise the human movement ceiling.

The power HUD reads the active shot or pass type from match state. Change its placement under Settings. Beginner and specialist trainer modes show contextual controls. Finishing, passing lanes, rainbow flick, bicycle finish and defending have dedicated practice setups and completion feedback. The selected player's shirt number and name appear on the pitch and in the HUD. Offline goal presentation shows the scorer and position, and the pause menu can replay the last goal recorded in the match.

PC and phone/tablet each store Auto, Low, Medium or High graphics and a 30 or 60 FPS cap. Broadcast 2.5D and Retro 2D keep the match available without WebGL. Broadcast 3D loads separately, adds the Blender rig and returns to the fallback renderer when WebGL fails. Touch controls include Shield and Close Control and preserve the existing joystick and multi-touch actions.

## Featured players

Each avatar uses an original face shape, hair silhouette, skin and body proportions on the shared rig. The named athletes appear in offline Featured Players practice with fictional match kits and gameplay tuning authored for this game. Web photographs were visual references and are excluded from the assets. The four profiles are outside club inventories, match rewards and online team selection.

| Footballer | Verified record and visual reference | Implemented style |
| --- | --- | --- |
| Alexander Isak | Liverpool No. 9, forward. [Liverpool profile](https://www.liverpoolfc.com/teams/mens-team/alexander-isak) · [Attacking space and finishing](https://www.liverpoolfc.com/news/close-guarantee-andoni-iraola-alexander-isaks-goalscoring-form) | Narrower finishing error under pressure. |
| Jamal Musiala | Bayern Munich No. 10, attacking midfielder. [Bayern profile](https://fcbayern.com/en/teams/first-team/jamal-musiala) · [First-touch turns and changes of pace](https://fcbayern.com/en/news/2026/02/pure-magic-jamal-musiala-and-the-evolution-of-the-number-10) | Tighter turns while dribbling in Close Control and quicker skill recovery. |
| Chloë Kelly | Arsenal Women No. 18, wide forward. [Arsenal profile](https://www.arsenal.com/fixtures/women/players/chloe-kelly-aT4r57u4Yngb) · [Shirt number](https://www.arsenal.com/news/chloe-kelly-signs-permanently-for-arsenal-aFcYI9s1CsnP) · [England profile](https://www.englandfootball.com/england/womens-senior-team/squad/chloe-kelly) | Flatter, quicker crosses that bend toward the box. |
| Alyssa Thompson | Chelsea Women No. 12, winger. [Chelsea profile](https://www.chelseafc.com/en/teams/profile/alyssa-thompson) | Faster acceleration from a standing or jogging start when sprinting. |

The supplied clips, AVIF stills and JPGs informed camera placement, player readability, pacing and menu hierarchy. The longer `I_Played_FC_27_Until_I_Lost` recording showed its collection and player card workflows at 04:52 and 10:21. EA and FIFPlay were references for connected controls and visual feedback. [EA gameplay deep dive](https://www.ea.com/games/ea-sports-fc/fc-27/news/pitch-notes-fc27-gameplay-deep-dive) · [EA shooting guide](https://help.ea.com/en/articles/ea-sports-fc/how-to-shoot/) · [FIFPlay controls](https://www.fifplay.com/fc-27-controls/)

## Model and animation coverage

Blender 5.3.0 ran `tools/blender/build_athlete.py` to author and export `art-source/blender/match-athlete.blend` and `public/art/match-athlete.glb`. The 629,232-byte export contains one skeleton with 17 joints, four facial shape keys, 5,952 triangles and 18 skeletal clips. The generated studio preview shows the same mesh and face shapes the browser loads. Each player uses one skinned draw, plus a separate shirt name and number at Medium or High. [Blender glTF documentation](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html)

| Coverage | Authored clips | Browser status |
| --- | --- | --- |
| Locomotion | Idle, Jog, Sprint, Jockey | Blends between speeds and defensive posture. Foot locking and turn-in-place blends still need more work. |
| Kicking and control | Pass, Shot, Roll, Rainbow, Heel | Triggers from match actions. Rainbow and Heel use delayed ball contact. |
| Airborne finishing | Volley, Header, Bicycle | Triggered by ball height and positioning. Bicycle has a timed feed in Practice Arena. |
| Goalkeeping and challenges | Catch, Parry, Slide | Match simulation selects the action. Dedicated variations for wide dives and reach remain limited. |
| Contact and celebration | BalanceLeft, BalanceRight, Celebrate | Match simulation drives the poses. Celebration and replay presentation are local. |

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --factory-startup --python-exit-code 1 --python tools/blender/build_athlete.py -- --preview ../Fifa.io-nextgen-model.png
```

## Performance measurements

The same starting ball carrier ran at approximately 12.64 m/s and sprinted at 18.04 m/s in baseline Authentic. The new build measured 5.58 m/s running and 8.40 m/s sprinting with the ball. Competitive changed from 13.89/19.81 to 6.29/9.15 m/s. These are straight-line simulation measurements with no opposition. Across 20 simulated matches for 900 ticks, a server tick took 2.15 ms at p95 and packed snapshots averaged 1,104 bytes.

The Low 2.5D renderer bounds canvas resolution, caches player frames and reuses the pitch while its camera position is stable. The script counted completed game draws while steering the ball carrier through three lanes in local Practice Arena. The browser processes ran on Windows. Software 3D numbers are from a separate stationary comparison.

| Renderer and session | Mean FPS | p95 frame time |
| --- | ---: | ---: |
| Chromium 2.5D desktop, Medium | 47.4 | 26.3 ms |
| Chromium 2.5D desktop, Auto reduced to Low | 47.9 | 29.0 ms |
| Chromium 2.5D phone emulation, Low | 58.0 | 25.4 ms |
| Chromium 2.5D tablet emulation, Low | 58.9 | 22.7 ms |
| Windows WebKit 2.5D phone emulation, Low | 8.6 | 231 ms |
| Windows WebKit 2.5D tablet emulation, Low | 7.3 | 217 ms |
| Chromium 3D desktop, SwiftShader Medium | 3.8 | 321.4 ms |
| Chromium 3D phone emulation, SwiftShader Low | 14.7 | 90.9 ms |

The Chromium mobile emulations ran near 60 FPS on average. Desktop Medium fell short of 60 FPS on this host. The moving WebKit test fell short of the 30 FPS target, and physical iPhone/iPad performance remains unknown. WebGL software measurements keep 3D in preview. The 3D JavaScript and model load only when the preview is selected. With the server running, use `node scripts/profile-renderers.mjs` for Chromium or `node scripts/profile-renderers.mjs test-results/profile-webkit --webkit` for WebKit.

## Scope and release

`npm run build` and the 19 unit and integration tests passed. Coverage includes rewards and persistence, deterministic restarts and finishing, inertia and collision balance, power state over the wire, practice contacts, and featured player isolation. The full browser run had 18 passes, 11 project-specific skips and one timeout reading the full canvas in Firefox. After the test switched to sampling a thumbnail, the live practice test passed in Chromium, Firefox and WebKit. Together those runs verified all 19 enabled browser cases. A separate local goal-line fixture verified the scorer panel, automatic replay, skipping, manual last-goal replay, and the 1–0 report. The supplied previews come from Blender and the running game.

The inspected implementation includes `src/shared/match.ts`, `src/shared/roster.ts`, `src/shared/wire.ts`, `src/server/online.ts`, `src/server/store.ts`, all three client renderers, `src/client/game.ts`, `src/client/main.ts`, the browser and economy tests, and `render.yaml`. Changes are in the simulation, wire layout, match options, trainer, graphics and HUD, practice profiles, Blender sources and regression checks. `git diff --name-only c6c0f93` gives the complete changed-file list.

The local branch is `upgrade/next-generation-football`, based on `c6c0f93`. Commits `747f473`, `12f6d82`, `5263b18` and `281647d` contain simulation, presentation and performance work. GitHub `main` was verified at `57d7b7d` when work began. The public Render health endpoint timed out and its deployed revision could not be verified. This build requires no migration of existing account data and preserves the Render configuration. The build remains local.

Full stadium cinematics, a navigable club headquarters, a broader animation and skill library, licensed league teams, expanded roster coverage, and photorealistic face assets remain outside this checkpoint. Broadcast 3D remains a preview because this environment cannot establish acceptable physical-device WebGL performance. Phone and tablet compatibility was checked in desktop-hosted WebKit emulation. Actual iPhone, iPad and controller hardware still need a device pass.
