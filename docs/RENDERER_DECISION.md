# Renderer decision

Broadcast 2.5D is the default match view. It gives the pitch depth, broadcast framing, shadowed players, readable markings and a tracked camera while keeping the server and mobile graphics load low. The original Retro 2D renderer remains available. The 3D broadcast renderer is a preview with on-demand assets and a working fallback when WebGL 2 fails. [Performance measurements](PERFORMANCE.md)

All three views consume the same `Snapshot` from `src/shared/match.ts`. The 3D preview is imported only when selected. `src/client/touchline.ts` draws the projected broadcast view, `src/client/render.ts` draws the retro view and shared radar, and `src/client/broadcast.ts` handles WebGL. The three modes share the same controls, clock, score and rules. Switching the renderer during a match does not restart it.

The Three.js preview loads an original skinned GLB with a 17-joint skeleton. Each of 22 footballers has its own skeleton pose. The client applies fictional kits, squad names and numbers, keeper palettes, skin tones and height variation. Joint pose blends cover running, slowing, kicking, jockeying, contact, sliding, diving and celebration. The model has a stylized silhouette and uses procedural animation at runtime. [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)

The verified test host gave Chromium a SwiftShader software WebGL adapter. The 3D preview did not clear the required frame-rate gates. The device-scale touch and desktop broadcast paths are therefore the practical shipping choices. Physical handset, discrete-GPU, GPU-memory and sustained 3D checks are still required before a 3D default is justified.

Settings retain separate renderer, graphics, camera, frame-rate, player-size and contrast controls. The browser setting can select the 3D preview. A local developer can also set `VITE_RENDERER_3D=true` before building to change the new-profile default. Existing settings take precedence. No production configuration or persistent player data is needed to switch.

## Optional artist handoff

The current project includes a complete starter model and requires no DCC installation. To replace that asset with higher-detail work, provide an original, licensed rigged `.glb` with embedded textures and an upright neutral pose, or the creator's `.blend` source and its textures if a GLB export is unavailable. Include the creator's credit and permission covering use and distribution in a public browser game. A clean unbranded kit and one generic face are sufficient to test compatibility. In order of value, include idle/jog/sprint loops, a plant-and-kick action, a side-on jockey, a stumble and a low goalkeeper dive. New rigs and animation clips still need import and retargeting work before they can replace the built-in player.
