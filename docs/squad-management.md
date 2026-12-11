# Squad management

Open **Club → My Team → Game Plans and bench** to save up to three tactical presets, name seven reserves and choose a captain or set-piece taker. In a club match, **Team** changes the active formation, width, line, press, mentality and build-up. Players move into the new shape from their current positions. Formation changes leave possession and the match clock intact.

Choose an outfield replacement or a goalkeeper for the corresponding position group. Queued substitutions enter during a stoppage. The match enforces five substitutions across three regular windows and allows changes at half-time without spending a window. Players sent off cannot be replaced and substituted players cannot return. The event timeline records both footballers, and training XP from the match accounts for time played. [IFAB Law 3](https://www.theifab.com/laws/latest/the-players/)

From a card's **Develop footballer** view, review how much XP one to three eligible cards will add. Each material costs 50 coins and the second and third cards give reduced XP. The starting XI, selected bench, protected cards, developed cards and other editions of the target footballer are ineligible. A spare card must be from the same position group. Confirming consumes one copy of each selected card in the same transaction that debits coins and records XP. A repeated request with the same key cannot charge the club twice.

The additive `005_team_setup.sql` migration stores team settings alongside existing squads. Browser-local clubs save settings and training receipts in their existing club records. Older saves still load with their existing lineup and a default bench drawn from eligible reserves.

## Verification

- Five regression checks cover live formation changes without teleporting, the wire payload, timing of substitutions, XP split by appearance, the configured penalty taker, protected training cards, and persistent training debits.
- The phone-sized browser flow saves and reloads a plan, tests its layout, switches formation mid-match, queues and cancels a reserve, then reviews and completes a real training spend. The database-backed club scenario additionally saves a set-piece role and applies its plan over the match socket before earning full-time rewards.
- The 20-match benchmark on the Windows test host measured 1.90 ms p95 for each batch of match ticks and a mean snapshot size of 1,182 bytes in standard matches.

The new editor stores the starting XI and the three tactical presets. Individual player instructions inside a plan and separate saved lineups are still pending. Production cloud progression and ranked matchmaking require the production account database.
