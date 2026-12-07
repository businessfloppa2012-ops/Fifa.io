# Development

## Architecture

| Path | Responsibility |
| --- | --- |
| `src/shared/match.ts` | Fixed 60 Hz gameplay, physics, AI, match rules and event statistics |
| `src/shared/wire.ts` | Quantized match snapshots for online clients |
| `src/shared/roster.ts`, `src/shared/economy.ts` | Player definitions, squad tactics, pack and objective definitions |
| `src/client` | Clubhouse UI, game runtime, Canvas renderer, device input and audio |
| `src/server` | Express, Socket.IO, match rooms, accounts and transactional progression |
| `migrations` | Repeatable baseline schema |
| `tests`, `scripts` | Gameplay, browser, persistence, profiling and import tools |

Offline and online matches step the same rules. The server manages live online inputs, positions, goals, clocks and results. A browser sends input vectors, action flags and sequence numbers. It interpolates 15 Hz snapshots, estimates movement for the locally selected player and corrects that estimate on each authoritative snapshot. A running room stays on one server process.

The session cookie holds an opaque random token. Its digest is stored in the database, passwords are salted and hashed with scrypt, and production sessions use Secure, HttpOnly, SameSite cookies. Purchases, objective claims and rewards record a ledger entry in the same transaction as the balance change. Purchases use per-account idempotency keys. Ranked and club rewards are issued from completed server runs with an activity threshold. Private and casual matches are unranked and offer no economy rewards.

## Roster snapshots

The shipped roster is a deterministic pool of 260 original fictional players. For authorized packs, use a local JSON file with `schema: 1` and an `entries` array. Keep a reviewed record of the usage terms and each fact's verification source. The importer requires a permission reference supplied by the pack author. The project owner is responsible for the permission review before deployment.

~~~json
{
  "schema": 1,
  "entries": [
    {
      "id": "f1001",
      "playerId": "licensed-example-footballer",
      "permission": { "approved": true, "reference": "Example permission record (replace with verified reference)" },
      "facts": {
        "name": "Example Footballer",
        "country": "Example Country", "club": "Example FC", "league": "Example League",
        "position": "CM", "number": 8,
        "source": "https://example.com/roster/example",
        "verified": "2026-01-01"
      },
      "gameplay": {
        "overall": 74, "rarity": "Uncommon", "edition": "Base", "ability": "Visionary",
        "foot": "R", "weakFoot": 3, "stars": 3, "secondary": ["WG"], "look": 17,
        "attributes": { "PAC": 70, "SHO": 62, "PAS": 81, "DRI": 77, "DEF": 62, "PHY": 68 }
      }
    }
  ]
}
~~~

Run `npm run roster:import -- path/to/pack.json --dry-run` to validate. Remove `--dry-run` to update the bundled snapshot and rebuild with `npm run build`. Importing the same card ID updates its definition while keeping the existing inventory ID. Changing the assigned identity of an existing ID is rejected. Use separate card IDs and a shared player ID for multiple editions of one footballer. Club and international numbers are separate fields. The importer also accepts an optional date of birth, height and national team. It does not download portraits. All cards use generated pixel portraits. Keep imported snapshot rows under version control for reproducible builds.

## Verification

~~~sh
npm ci
npm run build
npm test
npx playwright install chromium firefox webkit
npm run test:e2e
npm run bench -- 20
npm audit --omit=dev
~~~

The browser suite uses a separate local SQLite file and runs the compiled site. It exercises practice controls, layouts across eight viewport sizes, touch emulation, packs and reloads, independent multiplayer sessions, spectator access, reconnection, the public casual queue, and a completed server-authoritative club match. Browser emulation is separate from physical-device and controller certification. The unit suite covers the deterministic simulation, set pieces, ball handling, roster integrity, pack statistics, idempotency, insufficient funds, guest migration, and database reopen.

Release verification on December 7, 2026 passed a clean dependency install and production build, 10 unit/integration tests, and 16 Playwright tests across Chromium, Firefox and WebKit. Five project cases were intentionally skipped because the test runs once in Chromium or Firefox cannot emulate a mobile touch device. The production-mode smoke check returned a healthy homepage with accounts and ranked play explicitly disabled in the absence of a remote database. The Render Blueprint validated against Render’s published JSON Schema. The npm production audit reported zero known vulnerabilities.

On Windows the libSQL file handle can outlive test cleanup. The persistence test tolerates a locked temporary fixture after verifying the reopened database.

The local benchmark runs 20 simultaneous AI simulations and serializes 15 snapshots per match per second of simulation. An observed run produced a 0.70 ms p95 update on this Windows host and averaged 1,168 bytes per snapshot (about 17.5 KB/s per client before transport overhead). It excludes network I/O, production CPU limits and database writes. The runtime caps rooms at 35 to bound server work. Measure actual concurrent capacity and bandwidth on the chosen host before opening the game to a large audience.

## Release scope

0.1.0 is a playable first release. There has been no GitHub push, hosted deployment or remote database verification. Local account persistence, browser networking and the Render YAML schema can be verified independently.

- **Football rules and skills** — Classic includes standard restarts with simplified implementation, assisted receiver offside, foul and card logic, and penalties as live restarts. Advantage, indirect-free-kick enforcement, added time, substitutions, extra time and shootouts remain open. More move variants, detailed sub-attributes, tactical control, individual player match ratings and lifelike animation are also open.
- **Club management** — One saved XI, five formations and five tactics are available. Multiple squads, reserves, set-piece assignments, periodic and seasonal objectives, deep cosmetic inventories and a larger curated edition pool remain open. The current shop selects stadium themes. The seeded player records and game balance need playtesting before a public competitive season.
- **Online and accounts** — Online play currently uses one room process per server instance. A deployment restart ends live rooms. Match abandonment clears the room without awarding a result. Friend lists, reporting, private messages, moderation, richer ranking rules, Google sign-in, uploads, shared settings and admin tooling remain open. Account passwords have no automated reset flow.
- **Game modes** — Draft, seasons, career, tournaments, street football, futsal and skill challenges remain open. Menus present available modes.
- **Accessibility and presentation** — Reduced motion, high-contrast kits, camera zoom, volume, graphics and input controls are implemented. Custom touch positions, locale packs, richer match audio, and a broader set of stadiums and animations remain open.
- **Performance and verification** — Real mobile devices and game controllers, degraded network conditions, extended ranked play, deployment recovery and hosted sustained load require further testing. The hobby Blueprint has one free web service and needs an external libSQL database for durable online progression.
