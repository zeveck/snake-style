# Snake Style

*Roll, whip, survive the swarm.*

## Pitch

Pick Jade or Blaze and hold a swamp full of lily pads against ever-bigger waves of leaping frogs: 5, then 100, then a thousand. Roll through them, whip them off the pads, chain hits for combos, and when the swarm finally wins, watch every frog you beat parade past. This finish keeps the game exactly as it plays now. It makes it playable and big on a phone held sideways, gives every action a sound, and tidies the rough edges.

## Settings

- Platform: both. Desktop keyboard as now; phones with touch, landscape first.
- Target: web (plain HTML and JavaScript, no build step), in `game/`.
- Scope: small. A finish at leeway "little": no new levels, enemies, characters or mechanics.
- Budget: $20 for generated art and audio ($5 of it allowed for the shared design's mock pictures; expected spend there is $0–0.25, see the asset list).
- Tools available: audiogen (ElevenLabs, Creator plan), nanogen (Gemini, optional mock frame only), Pillow, ffmpeg, Playwright as Node scripts via npx (no playwright-cli). imagegen2/anim8gen are not needed: every new picture is composed in code from the person's own sprites.
- Credit: Rich Conlan (GAMEGEN_CREDIT). The existing credits ("Game Design: Sera Galvin & Rich Conlan") stay as they are.
- Decisions made on the player's behalf:
  - Phones play in **landscape**. Gameplay started (or rotated) into portrait shows a "turn your phone" hint first (the arena is 2:1, so portrait can only ever be a strip). Title, game-over and shared-result screens work in portrait with no hint.
  - Touch controls show on any touch-first device (`pointer: coarse`), whatever the width; keyboard hints show only on devices with a keyboard/mouse.
  - Keep the wave counts, swarm and all quirks listed in `design/ORIGINAL.md` (wave 2 = 100 frogs confirmed by the person).
  - The Delete-key instant death works only with `?test` in the address (agreed).
  - Add a saved best score (the only new "feature"): shown on the title and game-over screens.
  - Sound effects are new; music stays the original two Suno tracks, re-encoded smaller and looped cleanly.
  - Images are shrunk to the size they're drawn at (same pictures, much smaller files), so the game loads fast on phones.
  - Extra keys Z/J = Roll and X/K = Whip, because 0 and 1 are a stretch on laptops. 0 and 1 still work.

## The player's fantasy

A small, cocky bayou snake with a lot of style, holding the swamp against a frog apocalypse, then taking a victory lap through the numbers.

## Core loop

- **10 seconds:** hop between bobbing pads, roll into a frog or whip one off a pad, dodge the counter-leap, keep the combo alive.
- **1 minute:** a wave. Clear every frog, a 2-second breather with a wave banner, the next wave lands bigger.
- **Session:** a run ends when your health hits zero. The parade replays every frog you beat, you see your score against your best, and Play Again is one press away. Share links let you brag.
- **The mechanic it lives or dies by:** roll and whip feeling punchy and readable in a crowd. That's why sound and hit feedback are this finish's main additions, with swarm limits so they stay punchy at 1,000 frogs.

## Controls

### Desktop (unchanged, plus small additions)

| Action | Keyboard | Touch |
|---|---|---|
| Move left / right | ← → or A D | stick |
| Jump | ↑ or W (hold bunny-hops, as now) | stick up (see thresholds) |
| Drop through pad / dive | ↓ or S | stick down (see thresholds) |
| Roll | 0, Z or J (hold repeats every 45 ticks, as now) | Roll button |
| Whip | 1, X or K (hold repeats every 60 ticks, as now) | Whip button |
| Pause | P or Escape | pause button |
| Resume | P or Escape (as now, never a stray click) | Resume button, then 3-2-1 countdown |
| Mute | M (new) and the speaker button | speaker button |
| Volume | right-click speaker | long-press speaker |
| Select snake (title) | ← → | tap a snake |
| Start / Play again | Enter | Start / Play Again buttons |
| Instant death (test only) | Delete, only with `?test` | — |

Keyboard hints show both keys, e.g. "Roll 0 / Z".

### Phones and tablets: landscape (the main way)

Where nothing ever is (checked in the code):
- Lily pads run across almost the whole width (x ≈ 100–1200 logical; the last pad can touch x = 1200) at y ≈ 430–460; the snake starts on the leftmost pad.
- Nothing goes below logical y = 500 (`WATER_LEVEL + 50`, game.js ~571). So the **logical y 500–600 strip is always empty water**. Pads are not moved.

Arena size: the canvas is anchored to the top of the screen and scaled by
`scale = min(W / 1200, H / 600, (H − 5 − button − 8) / 500)`, so logical y = 500 always sits at least 8 px above the buttons' top edge. At 812x375 (60 px buttons) that is about 725x362 (today ~550x275); at 667x375 it is 667x333 with 42 px below; at 812x330, 617x308. The arena's side edges may sit up to ~15 CSS px under a notch (open water only; pads, HUD and controls never).

Layout:
- **Roll and Whip:** bottom-right, side by side (Roll left, Whip right), round, 8 px apart. 68 CSS px when the screen is ≥ 400 px tall, ~60 px below that. They **ignore `safe-area-inset-bottom`** and sit 4–6 px above the screen edge (the home-indicator area still takes taps). Right offset is `max(8 px, safe-area-inset-right)`; the side inset falls in the arena's gutter, so it costs no arena. Icons from `icon_roll` / `icon_whip`, small text label under each. Pressing one never cancels the other (fixes the original bug, game.js ~2156). Multi-touch: move and attack at once.
- **Stick (floating):** the catch area is the left ~40% of the screen, below the HUD. Where the left thumb lands becomes the stick's centre, clamped so the centre is at least 0.8 × radius from every screen edge; if the thumb goes past the radius, the base follows it. Base 110 CSS px, knob 48 px, shown only while touched. When not touched, a faint 40% ring sits bottom-left in the empty strip as a hint (wave 1 only).
- **Fade rule:** only the snake fades controls: if the snake is under a button or the visible stick, that control eases to 25% over 150 ms and holds at least 0.5 s before easing back. Frogs never fade anything (no strobing in swarms).
- **HUD:** a slim top strip: portrait chip + health bar + combo top-left, "Wave N · frogs left" top-centre, pause and speaker top-right, inside safe areas.
- **Fullscreen:** a fullscreen button next to pause on phones that support it (Android); entering fullscreen also calls `screen.orientation.lock('landscape')` (ignored where unsupported). iPhones use "Add to Home Screen", which opens full screen.

Stick thresholds (so drift never jumps or drops):
- Horizontal: deadzone 12% of radius, then proportional.
- Jump / drop: only past 55% of radius **and** within 40° of straight up / down.
- Pointer capture on the stick's pointer. Release on pointerup, pointercancel, lostpointercapture, window blur and visibilitychange. Same release list for each button.

### Phones: portrait

- Title, game over and an opened share link render properly in portrait (logo at true proportions, buttons stacked). No overlay there.
- When gameplay starts in portrait, or the phone is rotated to portrait mid-wave: the game auto-pauses and shows an overlay with the `turn_phone` picture (shown at 128 CSS px), "Turn your phone / sideways to play" (always broken after "phone", so "play" never sits alone on a line), a smaller second line "Rotation lock on? / Turn it off in Control Center." (broken after the question), and a quieter "Play upright anyway" button. Rotating back to landscape mid-run lands on the Pause screen (Resume → 3-2-1). If "Play upright anyway" was chosen (remembered), no overlay: the swamp spans the width at the top, and the stick and buttons sit in the empty space below it.

### The title and game-over screens on phones

- Title: logo at its true proportions (no squashing), both snakes beside it, a big Start button under the logo (never overlapping it), a "How to play" panel that opens on demand with the touch controls explained.
- Game over: everything fits a landscape phone without scrolling: logo smaller, score and best side by side, the frog tally in one row, the three buttons in one row with Play Again rightmost (nearest where the Roll/Whip thumb rests).
- Mash guard: game-over buttons (and Enter) ignore input for ~0.8 s after the screen appears, and ignore pointers that were already down when it appeared.

## Structure and difficulty

Unchanged. Endless waves with the original counts: 5 → 100 → 150 → 200 → 250 → 300 → 400 → 500 → 750 → 1000, then +250 a wave up to 2000. Poison dart frogs from wave 4, medium from 3, boss frogs from 6, as now. Wave 1 is the gentle lesson; wave 2's swarm is the real game (confirmed as intended). `?wave=N` and `?multiwave=N` stay for testing.

One small fairness fix that keeps the balance: today every frog of a wave spawns at a random x across the width at y = 100 (game.js ~2321), so some land on the snake. New: a spawn x within 100 px of the snake's centre is rerolled once to a random x outside that band. The "rain" look and counts are unchanged. Same rule in `spawnMultiWave`.

The 2-second breather between waves becomes 120 ticks counted in the update (today it's a `setTimeout` that keeps running while paused).

## Win, lose and progress

- Lose: health 0, then the game-over screen with the parade (unchanged). The 1 s delay before it (today a `setTimeout` in `gameOver()`) becomes 60 ticks, cancelled by `startGame()`; Enter is ignored while the screen is still `game`.
- No win: it's a score chase.
- Saved (localStorage, key `snakeStyle`, versioned JSON): best score, best waves, the last snake picked, mute and volumes (the existing `snakeStyleAudioMuted` / `snakeStyleVolumes` keys are read once and moved in), whether the player has made a sound choice, and the portrait "play anyway" choice. Reads are wrapped so a bad value never breaks the game.

## Screens

- **Title:** logo, Jade and Blaze (selectable), Start, best score, How to play (collapsible), speaker. Fixed: Start no longer overlaps the logo; the logo never squashes. Until the player has made a sound choice (saved), the speaker pulses with a small "Sound on?" label.
- **How to play:** controls for the device you're on (keyboard or touch), tips. Text otherwise unchanged; the 💫 / ⚡ bullets become a tiny roll icon and `ui_combo_star`.
- **Gameplay HUD:** as above on touch. Desktop keeps today's layout and keyboard hint bar.
- **Pause:** "PAUSED", Resume, Return to Title, mute. Music pauses. On phones, Resume starts a 3-2-1 countdown (ticks, ~0.5 s each) before play continues; inputs still held at "go" count as held from "go" (no stale latches); the pause button during the countdown cancels back to Pause. Desktop resumes at once with P/Escape, as now.
- **Wave banner (new, code-drawn):** during the breather, "WAVE N · 100 FROGS!" in logo yellow #f2d33a with the dark outline, centred over the sky, slides in and out; plays `sfx_wave`. Multiwave shows "WAVES A–B".
- **Game over:** as now (score, waves, frog tally, parade with replay/speed, Share, Play Again, Return to Title), plus "Best: N" and a "New best!" flash.
- **Shared result:** as now (opened from a share link), any orientation.
- **Turn your phone:** portrait overlay on touch devices, only during gameplay (see Controls).
- **Settings:** the existing volume menu (overall, music, SFX), now with SFX actually doing something. The speaker has `-webkit-touch-callout: none` and no text selection so long-press opens the menu, not iOS's callout.

UI glyphs: every emoji/symbol glyph is replaced with a small code-drawn pixel glyph (inline SVG), yellow #f2d33a on dark #1d3a1f, matching the touch buttons. Full set: muted, unmuted, pause, share, parade speed (❯ / ❯❯ / ❯❯❯, also set from game.js ~1658), replay, close, fullscreen. The stick is styled the same way.

## Juice

Swarm rules (one attack can hit dozens of frogs; feedback is per attack, not per frog):
- [must] A sound on every action (see the "plays when" list).
- [must] Hit pause: one per attack that defeats at least one frog, 2–3 ticks; none within 250 ms of the last.
- [must] Per-sound retrigger gap ~45 ms; at most 3 overlapping voices for hit and croak. On a kill the croak replaces the thwack. A compressor sits on the SFX bus. Hurt, wave, game over and new best are never skipped and duck the other effects by ~6 dB while they play.
- [should] One merged score pop-up per attack ("+340 ×12") at the hit point, existing font, at most 3 on screen.
- [should] Small screen shake on getting hurt and on a boss frog defeat, at most once per 1.5 s; off when "reduce motion" is set. Same 1.5 s limit for phone vibration when hurt.
- [should] Touch buttons squash a little when pressed.
- [should] `effect_hit.png` (the person's own art) flashes for ~6 ticks at the point of a killing hit, one per attack.
- [nice] `ui_combo_star.png` pulses beside the combo count at combo 5, 10, 20 and every +10.

## Art direction

- **Style line:** "Bright, chunky pixel art with bold dark outlines, lush green bayou palette (moss green, swamp teal, lily-pad green, sunny yellow highlights), cartoony and cute, flat shading with one highlight."
- **Style anchor:** the person's own sprites (kept exactly). No new picture is drawn by a generator: icons are composed in code (Pillow) from the person's own pixels, so they are exactly on-model.
- Palette: moss #3f6b2a, swamp teal #2f6f6a, pad green #6abf4b, logo yellow #f2d33a, Blaze orange #e2562b, UI dark #1d3a1f.
- Camera: side view, single screen. Logical resolution stays 1200x600 (2:1). All three canvases (title, game, parade) get backing size × `devicePixelRatio` (capped at 2); today none do.
- **Touch icons:** the person's own `jade_rolling` (Roll) and `jade_extended` (Whip) sprites in full colour, Lanczos-downscaled, with a yellow #f2d33a outline and a thin dark #1d3a1f outline outside it; ~13% margin, transparent. Blaze versions from `blaze_rolling` / `blaze_extended`, so the buttons match the chosen snake. Button disc solid #1d3a1f at ~70%. (Flat yellow silhouettes were tried first: the rolled-up ball read as a blob, so they were dropped.) Made before the mock-ups so the mock-ups show them.
- **turn_phone:** Jade (`jade_idle`) inside a code-drawn chunky phone outline (#1d3a1f, yellow rim), with a yellow curved "rotate" arrow; same outline weight as the touch icons.
- **App icon:** the whole `jade_idle` sprite, filling ~70% of the frame on moss #3f6b2a inside a rounded yellow border (reads well down to 32 px; checked). Maskable version padded onto #3f6b2a so the head sits in the safe zone. Check the 32 px favicon by eye.

## Audio direction

- Music: the existing title and gameplay tracks (kept). Still starts muted as the original chose; one tap of the speaker turns sound on. They stay streamed (not decoded), re-encoded to ~128 kbps, with loop points found by measurement (see Tech plan). The original level trims (title 0.6, gameplay 0.5 of the music volume, game.js ~374–375) move into per-track GainNodes. Game over now plays `sfx_gameover`, then the title track at ~60% under the parade (today it is silent; confirmed by the person).
- Effects: ElevenLabs sound effects, short and punchy, cartoony rather than realistic, so they sit with the Suno swamp music.
- Consistency: every prompt ends with the same suffix: "cartoon video game sound effect, dry, no reverb, no music, no voice". Generate at 0.5–1 s (generator minimum). Loudness-normalise each file at that length, before cutting (short cuts are too brief to measure), in tiers relative to −16 LUFS, −1 dB peak: combat and stingers (whip, roll, hit, croak, hurt, wave, combo, game over, best) 0 dB; jump, land, splash −4 dB; click −8 dB. Then ffmpeg: trim lead silence to <10 ms, cut to length with a 5–10 ms fade. mp3 only.

| Action | Sound | Plays when |
|---|---|---|
| Whip | quick wet tongue "thwip" | whip starts (each repeat while held) |
| Roll | spinning whoosh | roll starts (each repeat while held) |
| Hit frog | cartoon thwack | an attack hits but doesn't defeat |
| Frog defeated | short squeaky croak, pitch per type (boss deeper) | a frog is defeated (frogs make no other sound) |
| Splash | small water plop | the **snake's** `inWater` flips either way, checked in `Snake.update()` against the previous tick (not in `Entity`, which frogs share, game.js ~578); flips within ~10 ticks of the last are ignored |
| Jump | springy boing-lite | snake leaves the ground or water by jumping; also a title snake's jump |
| Land on pad | soft leafy pat | the snake goes from not on a pad to on a pad (same check and 10-tick guard as splash) |
| Player hurt | snake hiss + thump | snake takes damage |
| Wave start | swampy horn / bullfrog swell | wave banner appears |
| Combo milestone | rising sparkle chime | combo reaches 5, 10, 20, then every +10 |
| Game over | cheeky "wah-wah ba-dum-tss" | game-over screen opens |
| New best | short cheerful fanfare | "New best!" flash |
| UI tap | soft click | Start, Play Again, Return to Title, Share, Resume, How to play, parade replay/speed, snake select |

Pitch varies ±8% each play so repeats don't grate, ±5% for croaks (on top of the per-type pitch); wave, game over, new best and click never vary.

## Asset list

Kept assets (cost nothing; listed in `design/ASSETS.md` as "original"): all 29 images and both music tracks in `game/graphics/` and `game/audio/` (see ORIGINAL.md). They stay where they are.

Image size rule:
- Target = 2× the largest size the image is drawn at, in logical or CSS px; 3× for everything drawn on a canvas (snakes, frogs, pads, effects, logo), since canvas scale × DPR reaches ~2.4 on laptops. Includes DOM uses: game-over logo up to 550 CSS px, portraits 60–70 px, tally icons 32 px, game-over background full window.
- Keep exact aspect ratios; never trim. Backgrounds stay 1536x1024 (no upscale; the 3:2 → 2:1 stretch is kept).
- The title logo's draw size is hard-coded to 461 wide (today `logo.width * 0.3`, game.js ~1885, which would shrink with the file).
- `effect_hit` and `ui_combo_star` are used (Juice). `effect_splash`, `effect_combo`, `effect_death_particles` are no longer preloaded (files kept, noted in ASSETS.md). `effect_grapple` was never loaded.

New:

| ID | What it is | Tool | Size and format | Transparent | Animation | Priority |
|---|---|---|---|---|---|---|
| sfx_whip | whip | audiogen sfx | mp3, cut to <0.5 s | — | — | must |
| sfx_roll | roll | audiogen sfx | mp3, <0.7 s | — | — | must |
| sfx_hit | hit | audiogen sfx | mp3, <0.3 s | — | — | must |
| sfx_croak | frog defeated | audiogen sfx | mp3, <0.5 s | — | — | must |
| sfx_splash | splash | audiogen sfx | mp3, <0.6 s | — | — | must |
| sfx_jump | jump | audiogen sfx | mp3, <0.3 s | — | — | must |
| sfx_hurt | player hurt | audiogen sfx | mp3, <0.5 s | — | — | must |
| sfx_wave | wave start | audiogen sfx | mp3, 1–1.5 s | — | — | must |
| sfx_gameover | game over | audiogen sfx | mp3, 1.5–2 s | — | — | must |
| sfx_land | land on pad | audiogen sfx | mp3, <0.3 s | — | — | should |
| sfx_combo | combo milestone | audiogen sfx | mp3, <0.8 s | — | — | should |
| sfx_best | new best | audiogen sfx | mp3, 1–1.5 s | — | — | should |
| sfx_click | UI tap | audiogen sfx | mp3, <0.15 s | — | — | should |
| icon_roll (+ _blaze) | roll button icon (the snake coiled) | code (Pillow): `jade_rolling` / `blaze_rolling` in colour with yellow + dark outline | 136x136 png (2× of 68 px) | yes | — | must (made) |
| icon_whip (+ _blaze) | whip button icon (tongue lash) | code (Pillow): `jade_extended` / `blaze_extended` in colour with outlines | 136x136 png | yes | — | must (made) |
| turn_phone | Jade in a phone outline with a rotate arrow, shown at 128 CSS px | code (Pillow) from `jade_idle` + drawn phone/arrow | 256x256 png | yes | — | should |
| app_icon | square app icon: Jade on moss green in a yellow border | code (Pillow) from `jade_idle` (made) | 1024x1024 png → favicon 32/48, 180, 192, 512, maskable 512 | no | — | must |
| social_card | link preview, 1200x630 | code (screenshot of a composed title scene) | jpg | no | — | must |
| github_social | repo preview, 1280x640 | code (screenshot) | png | no | — | should |
| mock_landscape | (shared design only) landscape phone gameplay with the planned layout, snake on leftmost pad and on rightmost pad | code: game canvas captured at 1200x600 mid-wave 2, scaled to the planned arena size inside an 812x375 phone frame with notch, HUD and controls overlaid in HTML with the real icons | 1624x750 png ×2 | no | — | must (for sharing) |
| mock_portrait | (shared design only) portrait turn-phone overlay and upright layout | code: same capture + HTML overlay with the real `turn_phone` | 750x1624 png | no | — | should (for sharing) |
| mock_title | (shared design only) fixed phone title screen | code: title canvas capture + HTML overlay of the planned layout | 1624x750 png | no | — | nice |
| mock_frame | (shared design only) phone-in-hand frame | nanogen: generated **empty** (blank screen); the mock is pasted in by code, so no UI is redrawn | 1600x900 png | no | — | nice |

`favicon.svg` (an emoji) and the `apple-touch-icon` link (the 3:2 logo) are replaced with the app icon set.

## Tech plan

Work within the original code's structure (fix and extend, refactor only what blocks the work):

- **Files:** `game/index.html`, `game/config.js`, `game/game.js`, `game/style.css`, plus new `game/audio/sfx/*`, `game/graphics/ui/*` (new icons), `game/manifest.webmanifest`, `game/sw.js` (gamegen's template plus Range support, below), app icons, `game/social-card.jpg`. No `other-devices.js` (the game is for both). `package.json`'s `npm start` serves `game/`.
- **Game loop:** one `requestAnimationFrame` loop for everything (game, parade, title snakes). Today `update()` runs once per drawn frame (so 120 Hz plays twice as fast), the title and parade run their own rAF loops, and `startGame()` starts another `gameLoop()` each time. New: a fixed 60-ticks-a-second step with an accumulator (feel at 60 Hz unchanged), gaps clamped to 5 ticks, a global tick counter, the previous rAF id cancelled before any restart, auto-pause on `visibilitychange`/blur. All timers that affect play (wave breather, death delay, countdown, hit pause, banner) count ticks, not `setTimeout`. Music is never started from the loop: only on screen changes, unmute and game over (see Audio).
- **Smooth at 90/144 Hz:** draw interpolation, done cheaply in `render()`: each tick stores `prevX/prevY` on the snake, frogs, pads, particles and parade frogs; the draw pass sets x/y to the blend and restores them after. Snap (no blend) on spawn or moves over 100 px.
- **Scaling:** `viewport-fit=cover` in the viewport tag; heights use `100dvh` (fallback `visualViewport.height`), not `100vh`. Desktop: canvas fits the space at 2:1, letterboxed, layout unchanged. Touch landscape: canvas top-anchored at the scale in Controls (keeps logical y 500 above the buttons), HUD and controls overlay it. DPR on all three canvases, with the context transform re-applied after every resize. Recompute on `resize`, `orientationchange` and `visualViewport` resize.
  - Safe areas: insets are read from CSS variables that default to `env(safe-area-inset-*)`. Test-only `?insets=L,T,R,B` overrides them (Playwright always sees 0).
  - Parade: logic uses CSS width/height (`cssW/cssH`), not `canvas.width` (today `window.innerWidth`, game.js ~1266, which breaks once DPR applies); resized on resize, not just at start.
  - Title: background drawn "cover"; logo and snakes drawn in a uniformly scaled 1200x600 frame ("contain"; in portrait scaled to the width); snake taps hit-tested through the inverse of that transform; the logo's bottom edge is written to a CSS variable that positions Start (today the canvas is stretched to 100% × 100%, which squashes the logo).
- **Phone detection:** `matchMedia('(pointer: coarse)')` plus first `touchstart` turn on touch mode; a mouse/keyboard event turns keyboard hints back on. Width no longer decides it. Replaces `detectMobile()` and the CSS media-query tangle in MOBILE_FIX_PLAN2.md.
- **Input:** keyboard, stick and buttons each keep their own state; they are merged into the existing `input` object once per tick (today `updateKeyboardInput()` zeroes `input.x/y` every frame, game.js ~2179, wiping the stick). Pointer events with per-pointer tracking for the stick and each button. For jump, roll and whip: `action = held || pressedSinceLastTick`, so a quick tap is never missed and holding keeps today's behaviour (↑ bunny-hops, roll repeats every 45 ticks, whip every 60).
- **Audio:**
  - One `AudioContext`, resumed on the first input and again on `visibilitychange` back to visible and on any tap. `navigator.audioSession.type = 'playback'` when unlocking (if present), so the iPhone silent switch doesn't mute it.
  - SFX: decoded `AudioBuffer`s through the SFX gain (existing slider) and a compressor; swarm limits from Juice.
  - Music: stays streamed. Each track uses two `<audio>` elements routed through `createMediaElementSource` into its own track GainNode (the original 0.6 / 0.5 trims), then the music gain; `element.volume` stays 1. On the first input every music element is unlocked (play then pause, at gain 0). Loop points (body start, body end) per track live in config: the first play includes the intro; ~3 s before body end the partner element seeks to body start and waits for `seeked`; at body end a 150–300 ms crossfade hands over, scheduled by polling `currentTime` from the rAF loop (not `timeupdate`). Outro and trailing silence never play. Only the playing track's elements are active. Music is never decoded.
  - Loop points by measurement, not by ear: tempo from onset/energy autocorrelation; body end = last full bar before trailing silence; body start = the same bar position after the intro; check the seam with loudness within 2 dB on both sides and no silence. The title track's near-silent break at ~52.6–53.1 s must not be used as a seam.
  - A music module tracks the current track id; asking for the track already playing is a no-op (today `drawTitleScreen()` calls `playTitle()` every frame, game.js ~1834).
  - M toggles mute. Starts muted as before.
- **Poison frog hue:** today each poison frog draws with `ctx.filter = hue-rotate(...)` (game.js ~1005, ~1217; slow, and missing in older Safari). New: at load, pre-bake 12 hues × 2 poses into offscreen canvases with a hue-rotation colour matrix applied to `getImageData` pixels (not `ctx.filter`, which is the missing feature); each frog picks the nearest. Particles drawn with `fillRect`.
- **Saving:** one `snakeStyle` JSON object, version 1, as above.
- **Install and offline:** manifest (name and short name "Snake Style", `display: fullscreen`, `orientation: landscape`, theme #1d3a1f), icons, service worker registered only when not on localhost unless `?sw=1`.
  - Range-aware `sw.js`: the template answers every request with the full cached 200, but Safari's `<audio>` sends `Range` requests and needs 206. For a request with `Range`: take the cached full response (on a miss, fetch the file without `Range` and cache that 200), slice it, and answer 206 with `Content-Range`, `Accept-Ranges: bytes` and `Content-Length`. Never `cache.put` a 206.
- **Images:** Pillow downscale by the size rule in the asset list; PNGs stay PNG with alpha. Expect ~20 MB → ~2–4 MB. Check each by eye.
- **Performance at the swarm:** waves of up to 2000 frogs. If the budget in the definition of done isn't met: cache each frog sprite pre-scaled to its drawn size (offscreen canvas per type/pose/hue), and cap particles. No gameplay change.
- **Debug hook:** `window.__game` with:
  - `state()` (screen, wave, frogsLeft, score, best, health, snake, paused, touchMode)
  - `frames()` (frame log of screen changes), `levels()` returning 0 (endless), `goToWave(n)` (start fresh at wave n)
  - `ticks()` (tick counter), `perf()` (avg and worst update+render ms, % frames over 20 ms, and rAF intervals: avg, p95, % over 20 ms), `input()` (merged input this tick), `audioState()` including `music = {track, element, time, loops}`
  - Test-only (`?test`): `seekMusic(t)`, `&god=1` (the snake takes no damage), `?insets=L,T,R,B`. Read-only otherwise.

## Cut list

In order, if time or budget runs short:
1. The nanogen phone-in-hand frame, then the mock title picture.
2. The "new best" fanfare and UI click sounds (code-synthesized instead).
3. Score pop-ups, the combo-star pulse and the hit flash.
4. Draw interpolation (accept slight judder at 90/144 Hz).
5. The portrait overlay picture (text and the existing Jade sprite instead).
6. Floating stick (fixed position in the bottom-left strip only).

Never cut: landscape phone play with big arena, touch controls clear of the play band, sound on the core actions with swarm limits, the fixed timestep, music working through the service worker on iPhone.

## Effort and cost estimate

- **Effort:** no new content. One game screen re-laid out for phones (plus title, pause and game-over fitted to phone sizes, portrait included), a portrait overlay, an input rewrite for touch, Web Audio for effects plus streamed music routed through it with measured loop points, a Range-aware service worker, a wave banner, saving, install/offline, image shrinking, icons composed from the person's sprites, a single fixed-timestep loop with interpolation, pre-baked hues. Riskiest: the swarm's frame rate on phones; touch controls in a narrow strip next to iPhone insets; streamed music and crossfades on iPhone Safari (only checkable on the person's phone); keeping every quirk and the feel exactly the same after the timestep change.
- **Cost (forecast):**
  - 13 sound effects × ~2 tries × ~$0.12 ≈ **$3.10** (the only generated spend)
  - Icons, turn-phone and app icon composed in code from the person's sprites: **$0**
  - Mock-ups composed in code from captures: **$0**. Optional empty nanogen phone-in-hand frame ≈ **$0.05–0.25**
  - **Total ≈ $3.10–3.40 of $20.**

## Definition of done

- [ ] Starts with no errors at 1280x800, 1920x1080, 812x375 and 667x375 landscape phones, 375x812 portrait, and a 1024x768 tablet.
- [ ] Every kept quirk is still there: wave counts (5, 100, 150…), swarm, P-to-unpause on desktop, starts muted, parade cap, `?wave`/`?multiwave`; Delete only works with `?test`. Holding ↑ bunny-hops and holding 1 whips repeatedly, as in v0.6.5.
- [ ] Wave 1 is cleared with real input (keys on desktop; touch at 812x375). Waves 2–3 are cleared with real input under `?test&god=1` within 5 minutes.
- [ ] At 812x375, 667x375, 812x375 with `?insets=44,0,44,21`, and 812x330: screenshots with the snake on the leftmost and on the rightmost pad show no control over the snake or any pad; a measured check confirms every control's box lies below logical y = 500 or in a gutter.
- [ ] Stick, Roll and Whip work together with several fingers (CDP `Input.dispatchTouchEvent`), including releasing one button while holding the other; `__game.input()` shows the stick's value surviving the tick. A touch 20 px from the bottom-left corner, then pulling down, drops through a pad.
- [ ] Resting the thumb near the stick's centre never jumps or drops.
- [ ] Portrait: title, game over and an opened share link at 375x812 look finished; starting gameplay shows the turn-your-phone hint; rotating to portrait mid-wave pauses with the hint and rotating back lands on Pause; "Play upright anyway" works and is remembered.
- [ ] Losing, Play Again (twice in a row), Return to Title, Share and opening a share link all work; `ticks()` advances 60 per second after each restart (no double loop); mashing Roll/Whip/Enter through death does not skip the game-over screen.
- [ ] Speed: `ticks()` advances 60 ± 2 per second normally and with an uncapped rAF (Chromium `--disable-frame-rate-limit --disable-gpu-vsync`).
- [ ] Wave 10 in headed Chromium with GPU, under 4× CDP CPU throttle: average update+render < 12 ms and < 5% of rAF intervals over 20 ms (`perf()`).
- [ ] The game can always go on, even when played wrong ("No soft-locks" in review-roles.md): pausing mid-jump, pausing during the wave breather, pausing during the countdown, rotating mid-wave, hiding the tab, mashing every button.
- [ ] Every screen looks finished at every targeted size, from the first load (no single word left alone on a line in headings and overlay text): Start never overlaps the logo, the logo is never squashed (and still 461 wide after downscaling), nothing is cut off, no emoji glyphs remain.
- [ ] After unmuting: music and every listed sound play at the listed moments; roll sounds are audible over the wave-2 music at default sliders; a roll through 30+ frogs gives one hit pause, one pop-up and at most 3 croaks; frogs entering water make no splash; music loops with no intro repeat or silence gap (`seekMusic` to just before body end, `audioState().music.loops` increments); mute (button and M) and the volume sliders work and are remembered.
- [ ] Music plays with `?sw=1` after a reload (served by the service worker, Range requests answered 206).
- [ ] Best score is saved and shown.
- [ ] Installs as an app (icon check by eye at 32 px and maskable) and works offline.
- [ ] Real-phone checks by the person: touch feel, sound with the silent switch on, and music looping past its first loop on their iPhone.
- [ ] The original snakez folder is untouched.
