# Assets

Budget: $30 (raised from $20 at build, request 17). Spent so far: **$5.14**.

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
| icon_roll | `game/graphics/ui/icon_roll.png` (+ `icon_roll_blaze.png`) | code (Pillow) from `jade_rolling` / `blaze_rolling` | 2 (flat yellow silhouette rejected: unreadable blob) | $0 | accepted |
| icon_whip | `game/graphics/ui/icon_whip.png` (+ `icon_whip_blaze.png`) | code (Pillow) from `jade_extended` / `blaze_extended` | 2 | $0 | accepted |
| app_icon | `game/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.png` (48), `favicon-32.png` | code (Pillow) from the full-size `jade_idle` (from git history) | 2 | $0 | remade at 1024 in the build; reads at 32 px; maskable keeps Jade in the safe zone |
| turn_phone | `game/graphics/ui/turn_phone.png` (256) | code (Pillow) from `jade_idle` + drawn phone/arrow | 3 | $0 | redrawn in the build with a clean arrow head |

## Mock-ups (shared design only, in `design/mockups/`)

| ID | File | Tool | Cost |
|---|---|---|---|
| mock_landscape (left pad) | `mock_landscape_left.png` | code: real canvas capture (`raw_wave2_left.png`) + HTML overlay (`mock.html`), screenshot at 812x375 @2x | $0 |
| mock_landscape (right pad) | `mock_landscape_right.png` | same | $0 |
| mock_portrait | `mock_portrait.png` | same, 375x812 @2x | $0 |
| guide check | `check_guide.png` | same, with the logical y=500 line drawn | $0 |
| mock_title, mock_frame | — | skipped (cut list items 1) | $0 |

## Sound effects (audiogen, ElevenLabs creator plan)

All in `game/audio/sfx/sfx_<name>.mp3`, 128 kbps; prompt suffix ", cartoon video game sound effect, dry, no reverb, no music, no voice". Peaks ≤ −1 dB; rejected takes in `.gamegen/candidates/sfx/`. Verdicts by measurement (envelope, bands); to be heard in the play-test.

| ID | Prompt (short) | Tries | Est. cost | Notes |
|---|---|---|---|---|
| sfx_whip | single short whip crack: faint swish into a sharp crack (issue #1, replaced the slurpy original) | 1 + 4 | $0.60 | 0.31 s, −16 LUFS; peak 15 ms after onset (the old one took 192 ms) |
| sfx_roll | one quick spinning whoosh | 2 | $0.24 | 0.55 s; take 1 cut off |
| sfx_hit | punchy cartoon thwack | 1 | $0.12 | 0.29 s |
| sfx_croak | single short squeaky croak | 1 | $0.12 | 0.37 s; pitched per type in game |
| sfx_splash | small water plop | 1 | $0.12 | 0.50 s, −20 tier |
| sfx_jump | short springy boing | 1 | $0.12 | 0.29 s, −20 tier |
| sfx_hurt | snake hiss + thump | 2 | $0.24 | 0.47 s; kept take 1 (has thump) |
| sfx_wave | swampy bullfrog horn swell | 1 | $0.12 | 1.33 s |
| sfx_gameover | sad trombone wah-wah + ba-dum-tss | 3 | $0.36 | 1.70 s; take 1 had the clearest 3-part shape |
| sfx_land | soft leafy pat | 1 | $0.12 | 0.29 s, −20 tier |
| sfx_combo | rising sparkle chime | 1 | $0.12 | 0.63 s |
| sfx_best | short cheerful fanfare | 1 | $0.12 | 1.20 s |
| sfx_click | soft wooden UI tick | 1 | $0.12 | 0.13 s, −24 tier |
| sfx_heal | soft bright rising two-note chime, "ting-ting" (issue #2) | 1 | $0.12 | 0.71 s, −20 LUFS; C5 then G5 |
| sfx_heart | soft bubbly bloop with a tiny sparkle (issue #3) | 2 | $0.24 | 0.39 s, −20 LUFS; one rounded onset, rising glide |
| sfx_powerup | sparkly rising four-note flourish (issue #3) | 1 | $0.12 | 0.82 s, −16 LUFS; pitch climbs 1.2→4.7 kHz |
| sfx_powerdown | gentle downward "fwoop" (issue #3) | 3 | $0.36 | 0.45 s, −24 LUFS; one glide 1.8→0.6 kHz |
| sfx_shell | bright glassy clink (issue #3) | 1 | $0.12 | 0.29 s, −16 LUFS; 20 ms peak, 2.2 kHz ring |

**Sound total: $3.48** ($2.04 at build; $0.60 for issues #1 and #2; $0.84 for issue #3).

## Music (original tracks, re-encoded)

128 kbps CBR, same names, originals backed up in `.gamegen/music-originals/`. Loop points measured (`.gamegen/music-loops.json`), linear 200 ms crossfade:
- Title, 112 BPM: body 62.613 → 124.756 s (29 bars; a repeated chorus, seam −0.24 dB, similarity 0.92). The "last full bar" option (24.041 → 139.756) was rejected for a −2.85 dB step.
- Game, 150 BPM: body 67.628 → 131.628 s (40 bars, seam +0.65 dB, similarity 0.89).
- Size 6.8 MB → 4.6 MB. Cost $0.

## Issue #3 pickups (code, $0)

| ID | File | Tool | Notes |
|---|---|---|---|
| heart | `game/graphics/ui/heart.png` (104x96) | code (Pillow), pixel art | red with highlight, dark outline |
| pw_longroll / pw_shell / pw_megawhip / pw_doublejump | `game/graphics/ui/pw_*.png` (128x128) | code (Pillow) from the person's Jade sprites in a gold-ringed badge | drawn at 32 px, upscaled ×4 nearest |
| gold frog | (baked at load) | code: gold tint over the person's frog sprites | — |

## Issue #4: Jade reads as a cobra, Blaze's eye

| ID | File | Tool | Tries | Est. cost | Verdict |
|---|---|---|---|---|---|
| jade_swimming | `game/graphics/jade_swimming.png` (300x131) | imagegen2 edit ×2 (rejected: body changed / painterly hood), nanogen edit ×1 (accepted), magenta key cleaned in code | 3 | $0.15 | flared hood + yellow belly band; same pose and framing |
| jade_rolling | `game/graphics/jade_rolling.png` (300x297) | imagegen2 edit (accepted take 1: yellow belly along the inner coil); 5 hood attempts (imagegen2 ×1, nanogen ×4) all rejected (ear-like bumps or filled hole) | 6 | $0.55 | belly stripe, no hood: better than an ear |
| blaze_extended | `game/graphics/blaze_extended.png` (300x114) | code (Pillow): the missing eye was a transparent hole; painted on the sprite's pixel grid like blaze_idle/rolling | 1 | $0 | eye restored, nothing else changed |

Before/after: `design/screenshots/issue4-before-after.png`. Full-size finals in `.gamegen/candidates/art4/`. Art for #4: **$0.70**.

## Change (request 26): Jade's belly in her jumping and idle poses

`game/graphics/jade_jumping.png`, `jade_idle.png`: recoloured in code (Pillow) from the full-size originals: only the lime front-of-neck stripe (yellow-green pixels, r/g ≥ 0.75 / 0.68, head excluded) shifted to the gold of her whip and swimming poses (hue 52°, a little brighter). Pose, outline and green body unchanged. $0. Social card, GitHub preview and README title picture re-shot to match.

## Consistency pass (after request 26)

Every picture made from the snake sprites was remade from the current ones ($0, code):
- App icon set (`icon-512`, `icon-192`, `icon-maskable-512`, `apple-touch-icon`, `favicon`, `favicon-32`) and `ui/turn_phone.png`: Jade's lime belly recoloured to gold (same rule as the sprites).
- `ui/icon_roll.png`: redrawn from the current `jade_rolling` (yellow belly), same size and outline as before.
- `ui/icon_whip_blaze.png`: redrawn from the current `blaze_extended` (with its eye), same size and outline.
- `ui/pw_longroll`, `pw_shell`, `pw_doublejump`: redrawn from the current sprites.
- Unchanged (their sprites didn't change): `icon_whip`, `icon_roll_blaze`, `pw_megawhip`, `heart`.
- README screenshots re-shot (swarm, phone, game over, controller); social card and GitHub preview already re-shot.
- Left as they were on purpose: the plan's mock-ups (`design/mockups/`, `design/share/`) are a record of the plan.

## Special moves (issue #5)

| ID | File | Tool | Tries | Est. cost | Notes |
|---|---|---|---|---|---|
| sfx_venom | `game/audio/sfx/sfx_venom.mp3` | audiogen | 4 | $0.48 | wet "pthew" + bright fizzy spray tail; 0.55 s, −16 LUFS |
| sfx_rattle | `game/audio/sfx/sfx_rattle.mp3` | audiogen | 4 | $0.48 | 11 even dry clicks over 0.49 s (~18–20/s, a little slower than a real rattle); 0.60 s, −16 LUFS |
| icon_venom | `game/graphics/ui/icon_venom.png` (136) | code from `jade_idle`, green/purple droplets from the mouth | 2 | $0 | |
| icon_rattle | `game/graphics/ui/icon_rattle.png` (136) | code from `blaze_idle`, arcs at the rattle | 2 | $0 | |

Issue #5 spend: $0.96. Total spent: **$5.14** of $30.

## Change (request 46): Blaze's poses made consistent

Play showed Blaze's whip pose "goes off" in size and colour next to his other poses ($0, code, Pillow; originals kept in `.gamegen/originals/pre-blaze-match/`):
- `game/graphics/blaze_extended.png` (whip): colour-matched to `blaze_idle` (hue shifted ~7° toward orange, saturation and brightness mapped to the idle pose's, shading kept); the bright yellow belly stripe softened toward his idle pose's peach belly. Drawn at 100 px wide instead of 85, so his head is the size it is in his idle pose (the whip's hit reach is separate and unchanged).
- `game/graphics/blaze_swimming.png`: colour-matched the same way (it was redder and brighter too). Rolling and jumping were already close: unchanged.
- `game/graphics/ui/icon_whip_blaze.png`: rebuilt from the new whip pose with the same outline routine.
- Follow-up (request 47): `blaze_extended.png` and `blaze_swimming.png` re-inked: their outer outline was a soft dark red, unlike the near-black outline of his other poses. Pixels within ~4 px of the edge (and darker ones within 6 px) recoloured to the idle pose's near-black (18, 8, 12); tongue, eye whites and the swim splash untouched. `ui/icon_whip_blaze.png` rebuilt from the re-inked pose. Pre-ink copies in `.gamegen/originals/pre-blaze-ink/`.
- Follow-up (request 49): the re-inked whip pose's outline swallowed the thin tail tip and its rattle. Re-done from the pre-ink copy with a tapered outline (full weight on the head and body, about half along the tail, a 1 px edge on the rattle), and the rattle recoloured to the pale tan of his idle pose's rattle (segment shading kept). `ui/icon_whip_blaze.png` rebuilt.
- Follow-up (request 50): the whip pose's belly (a flat band, even in the original art) gets darker scale lines like his idle pose's belly (3 px rows every 11 px, blended toward (206, 104, 48)), and it's drawn at 120 px wide instead of 100 so his head and coil match the idle pose (the whip's hit reach is unchanged). `ui/icon_whip_blaze.png` rebuilt.
