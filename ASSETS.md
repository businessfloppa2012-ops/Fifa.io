# Asset and library licensing

## Football.io artwork, data and sound

- `public/art/stadium-hero.webp` is an original illustration made for Football.io with the built-in image generation tool. The prompt is in [Studio prompt](#studio-prompt).
- `public/art/mark.svg` and the menu icons were drawn for this project. `src/client/render.ts` generates the pitch, player sprites, radar and portraits with Canvas 2D.
- `src/client/audio.ts` generates short original effects with the Web Audio API.
- `src/shared/roster.ts` contains invented footballers, clubs, ratings and looks. It includes real country names as geographic labels. No external footballer data, real club marks, celebrity likenesses or third-party sports assets ship with this release.

## Fonts and libraries

- Inter and Barlow Condensed are vendored at build time through Fontsource packages and licensed under SIL Open Font License 1.1. Copies of the font license notices are in `public/licenses`.
- The npm dependency manifest and lockfile list the libraries. Express, Socket.IO, the libSQL JS client, Vite and TypeScript publish licensing notices in their npm packages. See [Express](https://github.com/expressjs/express), [Socket.IO](https://github.com/socketio/socket.io), [libSQL client](https://github.com/tursodatabase/libsql-client-ts), [Vite](https://github.com/vitejs/vite), [TypeScript](https://github.com/microsoft/TypeScript), and [Playwright](https://github.com/microsoft/playwright).

No open source license for the Football.io project source or original artwork is declared here. Ryan Edwards is the project owner.

## Studio prompt

> Create one original widescreen 3:2 landscape painted pixel-art splash image for Football.io, a modern retro 16-bit soccer video game. A three-quarter back view of an athletic fictional footballer with short dark hair wearing a deep teal kit with cool ivory trim and a large clearly blocky cream jersey number 10, running toward a classic black and ivory football in the foreground. He dominates the RIGHT 55 percent of the composition and is fully contained in the frame. Another much smaller coral-jersey defender on the far right in middle distance. Packed European-style fictional stadium at blue hour with layered navy grandstands, violet mist, pink-magenta accent strips and a tower of bright stadium floodlights above upper right. Rich deep navy shadows and controlled saturated teal, violet and neon-periwinkle highlights with the occasional yellow glint. Distinct sharply resolved visible pixel clusters inspired by original 16-bit game box artwork, cinematic perspective, painterly detail within pixel constraints, editorial composition, no blur. Leave the leftmost ~38 percent near-black, empty and atmospheric as a dark seamless backdrop for separately rendered interface text. No added typography, no wordmarks, no logos, no UI, only the single jersey number. Full bleed, no frame or border.
