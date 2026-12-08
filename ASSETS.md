# Retro League art and licensing

- `public/art/retro-kickoff.webp` is an original ImageGen title illustration. The RGB WebP uses a nearest-neighbor 768 × 512 resize of the source output.
- `art-source/retro/showcase.png` is an original transparent ImageGen source sheet. `python scripts/prepare-showcase.py art-source/retro/showcase.png` produces the public 64 × 100 artwork and 64 × 48 portraits. It hardens alpha, trims each subject and aligns the frames. All four identities are existing fictional card IDs, listed in `src/client/appearance.ts`. The supplied Ronaldo reference stays outside the repository.
- `src/client/sprites.ts` authors reusable 32 × 32 match animation frames with a fixed foot anchor at (16, 26), 19 motion sets, four facings and a bounded 512-frame runtime atlas. Player appearance, stance and selected details are keyed by existing card identifiers. `src/client/render.ts` draws the field, goals, stands, ball, aim guide and radar. `public/art/retro-mark.svg` is the original crest.
- `src/client/audio.ts` synthesizes original effects and an optional menu tune. No external recording is required.
- Pixelify Sans and Inter use the SIL Open Font License. See `public/licenses`. The npm lockfile lists runtime and development libraries.

The project and art have no declared open source license. Ryan Edwards is the project owner.

## ImageGen prompts

Both assets used the built-in ImageGen tool.

**Stadium illustration.** Original 3:2 16-bit association-football cover with an amber-kit fictional striker, view from behind a goal, a small city ground with floodlights at dusk, a navy and apricot palette, and space in the upper left for typography. Square-pixel clusters, full bleed, no text or logos.

**Showcase source.** Use the supplied Ronaldo image as a style reference for dark outlines, strong faces, athletic proportions, and shaded kits. Four equal columns with original fictional identities and a shared feet baseline. Turquoise dark-skinned No. 9 with short curls, coral No. 8 with brown side part, orange No. 11 with blonde ponytail, and purple No. 1 goalkeeper with a tapered haircut and gloves. Transparent background, consistent pixel scale, no marks or scenery.
