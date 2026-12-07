# Football.io

An original retro 11-a-side football game by Ryan Edwards. Play a full match against the AI, share one device with a second player, or join an online room. Build a club with fictional footballers, earn coins in eligible matches, and use them to recruit players or open packs.

## Run locally

Install Node.js 24 and npm, clone or extract the repository, then run these commands from its root.

~~~sh
npm ci
npm run build
npm start
~~~

Open [Football.io on localhost](http://localhost:4173). Use `npm run dev` for frontend development with same-origin API and multiplayer. Local accounts, squads and coins use `data/football.sqlite` by default. `npm run migrate` initializes the schema and roster explicitly. Application startup also applies the baseline migration.

## Play

- **Kickoff** plays an AI match without an account. Choose clubs, difficulty, length, stadium, weather and rule options. Arcade uses rebound walls. Classic adds restarts, offside and foul calls.
- **Practice Arena** starts immediately, with no match clock. **Local Multiplayer** accepts two sets of keyboard or controller inputs.
- **Online Play** includes public casual and ranked queues. In a private match, copy the invite link, then ask both players to ready up. A third browser can spectate with the room code after kickoff. Private matches can be replayed from the lobby.
- **My Squad** lets you edit the lineup on the formation pitch, auto-select an XI, and save it. Choose **Play for Club** from My Squad to play an AI match that earns rewards. Ranked Rivals requires a named account.
- **Profile** lets you start a guest club for 5,000 coins and an XI. Secure the guest club with a username and password to carry its progress to another device.

| Keyboard | Action |
| --- | --- |
| WASD or arrows | Move and aim |
| Space | Sprint, driven pass or lobbed through ball modifier |
| J | Pass on release, standing tackle when defending |
| K | Shoot on release, slide tackle when defending |
| L / I | Through ball / cross or long pass |
| Q / E / R | Switch footballer / skill move / teammate press or keeper rush |
| Shift / C | Close control or finesse modifier / shield or chip modifier |
| T / Esc | Cycle tactics / open match menu |

Hold J, K or I to build power, then release. Use direction to place shots. Mobile landscape play uses a touch joystick and action buttons. Standard gamepads use the left stick or D-pad for movement, A to pass, B to shoot, X to cross, Y for through balls, LB to switch, RB for pressing, LT for close control and RT to sprint. Player 2 can use a second gamepad or a number pad with Num Lock on. The number pad uses 8/4/2/6 to move, 0 to sprint, 1 to pass, 3 to shoot, 5 for through balls, 7 for crosses, 9 to switch and Decimal for skill moves.

## Deploy on Render

1. Push the repository to a GitHub repository you control.
2. In Render, create a Blueprint for that repository using the supplied `render.yaml`. It selects one **Free** Node web service. Review the selected plan before syncing.
3. Deploy and open the HTTPS service URL. Check `/health` and `/api/capabilities`.
4. To enable durable club progression and ranked play, configure an existing remote libSQL database by setting `DATABASE_URL` and `DATABASE_AUTH_TOKEN` in Render. Use a database plan that meets your no-billing requirement. Leave both variables unset for guest matches, practice, and unranked online play with progression disabled.
5. Optionally set `PUBLIC_BASE_URL` to the canonical HTTPS origin for exact origin matching. If unset, requests are checked against the incoming host. Render supplies `PORT` and the Git commit for the application version.

The Node server binds to `0.0.0.0` and serves the client, API and multiplayer from the same origin. Socket.IO uses the current page’s HTTPS or HTTP scheme and reconnects to the same service. A live room can recover a seat for up to 45 seconds if the process stays alive. A deploy, cold start after the process has stopped, or server restart clears live rooms. Return to Online Play and create or join a fresh room. Completed eligible matches and club progress are stored in the configured database.

Free web services can spin down after 15 idle minutes and take about a minute to wake. Their filesystem is ephemeral. Production startup refuses a file database. The Blueprint provisions no database or disk. [Render free service limits](https://render.com/docs/free) · [Render WebSockets](https://render.com/docs/websocket)

## Project documentation

- [Development notes and release scope](DEVELOPMENT.md)
- [Asset and library licensing](ASSETS.md)
- [Changelog](CHANGELOG.md)
- [Local configuration example](.env.example)

Independent project. Football.io has no affiliation with FIFA, EA Sports, or any real-world club or player.
