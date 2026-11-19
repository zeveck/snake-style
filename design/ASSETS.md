# Assets

Budget: $20. Spent so far: **$0.00**.

## Original (kept, the person's own; cost $0)

| Asset | File | Source | Status |
|---|---|---|---|
| Jade, 5 poses | `game/graphics/jade_{idle,jumping,rolling,swimming,extended}.png` | original (ChatGPT + hand edits) | keep; style anchor |
| Blaze, 5 poses | `game/graphics/blaze_*.png` | original | keep |
| Frogs, 4 types × 2 poses | `game/graphics/frog_*.png` | original | keep |
| Lily pads | `game/graphics/lilypad_{small,large}.png` | original | keep |
| Effects used | `effect_hit.png`, `ui_combo_star.png` | original | keep; to be drawn (Juice) |
| Effects not preloaded | `effect_splash.png`, `effect_combo.png`, `effect_death_particles.png`, `effect_grapple.png` | original | files kept, not loaded |
| Logo | `game/graphics/logo_title.png` | original | keep |
| Backgrounds | `swamp-background-day.jpg`, `title-background_swamp.jpg` | original | keep (1536x1024) |
| Music | `game/audio/*-slither-and-slide-suno-v5.mp3` | original (Suno) | keep; re-encode ~128 kbps in the build |

All images get downscaled in the build (size rule in GAME_DESIGN.md); none regenerated.

## New (made so far, in `.gamegen/candidates/`)

| ID | File | Tool | Tries | Cost | Verdict |
|---|---|---|---|---|---|
| icon_roll | `icon_roll.png` (+ `icon_roll_blaze.png`) | code (Pillow) from `jade_rolling` / `blaze_rolling` | 2 (flat yellow silhouette rejected: unreadable blob) | $0 | accepted |
| icon_whip | `icon_whip.png` (+ `icon_whip_blaze.png`) | code (Pillow) from `jade_extended` / `blaze_extended` | 2 | $0 | accepted |
| app_icon | `app_icon_1024.png`, `app_icon_maskable_1024.png` | code (Pillow) from `jade_idle` | 1 | $0 | accepted; reads at 32 px |
| turn_phone | `turn_phone.png` | code (Pillow) from `jade_idle` + drawn phone/arrow | 2 | $0 | accepted for mock-ups; tidy the arrow head in the build |

## Mock-ups (shared design only, in `design/mockups/`)

| ID | File | Tool | Cost |
|---|---|---|---|
| mock_landscape (left pad) | `mock_landscape_left.png` | code: real canvas capture (`raw_wave2_left.png`) + HTML overlay (`mock.html`), screenshot at 812x375 @2x | $0 |
| mock_landscape (right pad) | `mock_landscape_right.png` | same | $0 |
| mock_portrait | `mock_portrait.png` | same, 375x812 @2x | $0 |
| guide check | `check_guide.png` | same, with the logical y=500 line drawn | $0 |
| mock_title, mock_frame | — | skipped (cut list items 1) | $0 |

## Sound effects (to make in the build)

13 × ~2 tries × ~$0.12 ≈ $3.10. Not started.
