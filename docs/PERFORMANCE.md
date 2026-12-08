# Performance

The broadcast game uses a fixed 60 Hz simulation. Auto chooses Low for touch devices. On desktop, Auto begins at Medium and reduces the broadcast backing resolution to Low when delivery falls below budget. The 30 FPS and 60 FPS controls affect drawing; match time and input stay on the fixed step. Low limits the drawing surface and removes grass stipple and some weather effects. Medium is limited to 1366 pixels of backing width for the 2.5D view. High adds turf detail and supports up to 1920 pixels of backing width.

## Windows measurements

Short practice samples using the compiled application in Playwright Chromium. Desktop viewport 1920×1080. Emulated phone viewport 844×390 with touch and device scale 2. The table reports observed browser frame cadence. The WebGL preview used SwiftShader. Values vary with system load.

| Mode | Observed FPS | 95th-percentile interval | Canvas backing size |
| --- | ---: | ---: | --- |
| Desktop Retro 2D, Medium | 60.1 | 16.7 ms | 1920×949 |
| Desktop Broadcast 2.5D, Medium | 46.5 | 33.4 ms | 1366×675 |
| Desktop Broadcast 2.5D, High | 40.4 | 33.4 ms | 1920×949 |
| Desktop Broadcast 2.5D, Auto after stepping down to Low | 48.4 | 33.4 ms | 1000×494 |
| Emulated phone Broadcast 2.5D, Low | 60.0 | 16.8 ms | 844×311 |
| Desktop true 3D, Medium | 2.6 | 466.6 ms | 1920×949 |
| Emulated phone true 3D, Low | 6.9 | 183.4 ms | 658×242 |

The WebGL prototype missed the frame-rate gate on this adapter. Its additional module and GLB transferred about 1.73 MB before compression, below the asset target. Observed JS heap samples were about 10 MB in 2.5D and 31–37 MB in the 3D run. JS heap excludes graphics memory and other browser processes. Peak texture or GPU memory, a complete-match memory profile and benchmark runs on physical phones and discrete GPUs remain open.

A local sample of 20 matches measured 1.44 ms p95 and 2.70 ms p99 for simulation and serialization. A repeat while browser QA was running reached 9.02 ms p95 and 29.37 ms p99. The average payload was 1,169 bytes at 15 snapshots per second, or about 17.5 kB/s per client before transport overhead. These figures reflect one Windows host rather than measured Render capacity. Render still runs the Node simulation and serves files. The client draws the match.

## Reproduce

With the production build running locally, run `node scripts/profile-renderers.mjs`. It captures desktop and phone shots and prints the sample metrics and any JavaScript errors. Supply a path as the first argument to change the output folder. Use `--only=broadcast-auto` for the adaptive desktop case. The `--hardware` run attempts D3D11 and will exercise the fallback if that adapter is unavailable. Server-only measurements use `npm run bench -- 20`.
