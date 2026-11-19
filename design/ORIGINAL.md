# The original: Snake Style v0.6.5 (survey)

Surveyed 2026-11-19 from `D:\LocalDev\ClaudeCode\snakez` (41 commits, last game change v0.6.5, 2025-11-28). Played at 1280x800 desktop, 375x812 portrait phone and 812x375 landscape phone.

## What it is

A single-screen swamp arena beat 'em up. Pick Jade (green) or Blaze (red/orange) snake on the title screen, then survive endless waves of frogs that leap at you. Two attacks: roll (0) and tongue whip (1). Lily pads bob on the water; swimming is slower with weaker jumps; down drops through a pad. Combo multiplier on quick successive hits. Game over shows score, waves completed, a frog-type tally, and a "parade" of every frog you defeated hopping across the screen, with replay and speed buttons, plus a shareable link (`#score=…&waves=…`) that rebuilds the screen. Plain HTML + canvas + JS, no build step: `index.html`, `config.js`, `game.js` (~2,700 lines), `style.css`.

## What works (desktop)

- Title screen with canvas logo, both snakes (click to jump), arrow-key selection, Enter/Start to begin.
- Movement, jumping, swimming, lily pad landings (including targeted jumps from water), drop-through.
- Roll and whip, damage, knockback, combo counter, health bar, death.
- Waves: 5, 100, 150, 200, 250, 300, 400, 500, 750, 1000, then +250 to a cap of 2000. Poison dart frogs from wave 4.
- `?wave=N` and `?multiwave=N` test options.
- Pause (P on desktop; the pause button on phones). Unpausing on desktop needs P (deliberate, v0.5.9).
- Music: title track and gameplay track (Suno, "Slither and Slide"), mute button, right-click volume menu (overall/music/SFX), saved in localStorage. Starts muted.
- Game over screen, frog parade, share link, Play Again, Return to Title.
- No console errors in a short play.

## What's broken or missing

1. **Phones can't play it.** `detectMobile()` needs a touch screen AND width < 768, so a landscape phone (812 wide) is treated as a desktop: no touch controls, keyboard hints shown. In portrait (375x812) the canvas is 2:1, so the swamp is a ~375x190 strip; the joystick/buttons exist in HTML but the CSS keeps them hidden, and the keyboard hint bar shows instead (MOBILE_FIX_PLAN2.md has the CSS detail). Four assessment docs and two fix plans describe this; none of it was implemented.
2. **Touch button bug:** releasing either action button clears both roll and whip.
3. **Title screen, desktop:** the Start button overlaps the bottom of the "STYLE" logo.
4. **Title screen, phone portrait:** the logo is squashed tall and thin.
5. **No sound effects at all.** The SFX volume slider exists but nothing plays through it. README credits say "Sound Effects: TBD".
6. **No saved best score.** Only audio settings are saved.
7. **Heavy images:** 29 images, ~20 MB, many 700–1500 px wide but drawn at 30–80 px. Slow first load on phones.
8. `package.json` `npm start` serves the project root; after the move it must serve `game/`.
9. No app icons / install-as-app, no social preview image (SEO meta tags exist and point at a canonical URL; SOCIAL_AND_SEO_ADVISORY_PLAN.md is the person's own checklist).

## Possibly intended quirks (keep at leeway "little")

- **Wave 2 jumps from 5 frogs to 100, wave 3 to 150**, filling the swamp with a swarm. Deliberate rebalance in v0.6.3 ("Rebalanced wave difficulty… 5 → 100 → 1000+"). The person confirmed: keep.
- **Delete key = instant death** (playtesting shortcut, v0.4.5). Person agreed: keep, but only when the address has `?test`.
- **Desktop pause needs P to unpause** (clicks don't), deliberate.
- **Audio starts muted** with 60% volume, deliberate (v0.4.0).
- **The frog parade can be thousands of frogs** (capped at 2,500), deliberate spectacle.
- Endless waves, no "win": it's a survival score game.

## Assets (all kept)

| File(s) | What | Verdict |
|---|---|---|
| `jade_{idle,jumping,rolling,swimming,extended}.png` | Jade, 5 poses | keep (style anchor) |
| `blaze_{…}.png` | Blaze, 5 poses | keep |
| `frog_{small,medium,poison_dart,large_boss}_{idle,jumping}.png` | 4 frog types × 2 | keep |
| `lilypad_{small,large}.png` | pads | keep |
| `effect_{combo,death_particles,grapple,hit,splash}.png`, `ui_combo_star.png` | effects | keep |
| `logo_title.png` | "SNAKE STYLE" pixel logo | keep |
| `swamp-background-day.jpg`, `title-background_swamp.jpg` | backgrounds | keep |
| `audio/*-slither-and-slide-suno-v5.mp3` | title + gameplay music | keep |

Style: bright, chunky pixel art with dark outlines; lush green bayou with cypress trees and Spanish moss; snakes cute and cartoony. Made with ChatGPT + hand edits (GRAPHICS_PROMPTS.md has the prompts).

All images will be downscaled (same pictures, smaller files) for faster loading; none regenerated.
