# Retro League

An original 2D 11-a-side football game by Ryan Edwards. Play a full match, manage a six-fixture domestic season, share one device with a second player, or join an online room.

## Run locally

Install Node.js 24 and npm, clone or extract the repository, then run these commands from its root.

~~~sh
npm ci
npm run build
npm start
~~~

Open [Retro League on localhost](http://localhost:4173). Use `npm run dev` for frontend development with same-origin API and multiplayer. Local accounts, squads and coins use `data/football.sqlite` by default. `npm run migrate` initializes the schema and roster explicitly. Application startup also applies the baseline migration.

## Play

- **Kickoff** plays an AI match without an account. Choose clubs, difficulty, length, stadium, weather and rule options. Arcade uses rebound walls. Classic adds restarts, offside and foul calls.
- **Practice Arena** starts immediately with no match clock. Open **Drills** for finishing, passes, defending, rainbow flicks and bicycle kicks. **Featured Players** starts practice as Alexander Isak, Jamal Musiala, Chloë Kelly or Alyssa Thompson. **Local Multiplayer** accepts two sets of keyboard or controller inputs.
- **Season** saves fixtures, your position and club budget in this browser. **Front office** manages the training ground and medical centre with season funds. These funds and results are separate from server-run club progression.
- **Match preview** offers kit choices, match length, weather, difficulty and camera settings. The match uses one pixel-art Canvas 2D renderer across devices.
- **Online Play** includes public casual and ranked queues. In a private match, copy the invite link, then ask both players to ready up. A third browser can spectate with the room code after kickoff. Private matches can be replayed from the lobby.
- **My Squad** lets you edit the lineup on the formation pitch, auto-select an XI, and save it. Choose **Play for Club** from My Squad to play an AI match that earns rewards. Ranked Rivals requires a named account.
- **Profile** lets you start a guest club for 5,000 coins and an XI. Secure the guest club with a username and password to carry its progress to another device.

| Keyboard | Action |
| --- | --- |
| WASD or arrows | Move and aim |
| Space | Sprint, driven pass or lobbed through ball modifier |
| J | Pass on release, standing tackle when defending |
| K | Shoot on release, slide tackle when defending |
| L / I | Charge and release a through ball / cross or long pass |
| Q / E / R | Switch footballer / skill move / trigger an attacking run or contain and rush |
| Shift / C | Close control, jockey or finesse modifier / shield, chip or pass-and-follow modifier |
| T / Esc | Cycle tactics / open match menu |

Hold J, K, L or I to build power, then release. Use direction to place shots and passes. Hold Sprint as you release Shoot for a low drive, or release Through for a lob. Close Control plus Through plays a short lifted pass. Keep Shield held as you release Pass to cue a follow-up run. Press R while carrying to send an off-ball teammate forward. Tap **Skip replay** or press Esc to leave a local goal replay.

For a rainbow flick, hold Sprint and tap Skill with a four-star player. Shield and Skill try heel-to-heel. Shield and Shoot near a loose airborne ball can trigger a bicycle kick if the player is facing away from goal. Practice places the ball and players for these moves.

Auto graphics starts at Low on touch devices. On desktop it starts at Medium and lowers the broadcast resolution if frame delivery is slow. **Settings** stores graphics quality and the 30/60 FPS limit independently for PC and phone/tablet. It also offers player size, high-contrast kits, camera zoom, four broadcast angles and separate passing and shooting assistance. Landscape gives touch controls more room. Standard gamepads use the left stick or D-pad to move, A to pass, B to shoot, X to cross, Y for through balls, LB to switch, RB for pressing, LT for close control and RT for sprint. Player 2 can use a second gamepad or the number pad with Num Lock on. The number pad uses 8/4/2/6 to move, 0 to sprint, 1 to pass, 3 to shoot, 5 for through balls, 7 for crosses, 9 to switch and Decimal for skill moves.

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
- [Retro League redesign, compatibility and performance report](docs/RETRO_LEAGUE.md)

Retro League is an independent project.
