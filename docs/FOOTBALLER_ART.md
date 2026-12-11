# Retro League footballer art

The two default International XIs field 22 different real footballers. The collection has 24 illustrated identities across International and Scout editions. Older collections can keep all 260 original fictional identities with their procedural appearance. My Squad → Load International XI swaps the editor to the current international starters.

## Assets

Each illustrated player has a full-body image, card portrait, and three gameplay atlases. The PNGs total about 441 KiB. The six-cell walk atlas adds two original stride poses each from the side, front and rear. Left-facing motion mirrors the side. The sprite renderer uses this sheet for walking and for front- and rear-facing running. The illustrated side poses cover ready, running, dribbling, and sliding or low diving. The second sheet adds front and rear movement, striking or catching, and celebration or a high save. Skill and recovery animations combine the original poses with the shared timing and movement library in `src/client/footballer-art.ts` and `src/client/sprites.ts`.

The art uses separate country and club palettes for individual practice and previews. Both match sides use their selected kit colors. Club affiliations carry source URLs and a verification date. Card and international numbers stay separate from the club number.

Use Preview animations on a player's card to examine direction, contact timing and kit colors. The renderer scales the images with nearest-neighbor sampling. The source sheets, ImageGen requests and local packing instructions live in `art-source/real-footballer-atlases` and `scripts/pack-footballer-art.py`. The packaging script uses Pillow.

```powershell
node scripts/verify-footballer-art.ts
npm run build
npm test
npm run test:e2e
```

## Remaining coverage

The [roster expansion queue](ROSTER_EXPANSION.md) and individual pose-by-pose animation for every required action and diagonal remain outside the current coverage. See the [squad management revision](squad-management.md) for saved Game Plans, reserves and substitutions. Cloud progression and Ranked depend on the existing production account database. Physical iPhone, iPad and controller tests require device access.
