# Design review log

## Round 1 (player, builder, art & sound director)

All three checked the design against the code (`game/`). Findings, merged and de-duplicated. P = player, B = builder, A = art/sound.

### Must-fix
1. **Touch controls cover the play band** (P1, B3). Pads run x≈100–1200 at y 430–460; the snake starts on the leftmost pad; entities never go below logical y=500 (`WATER_LEVEL+50`, game.js 571–575). At 812x375 a 120px joystick bottom-left covers the start pad; a 76px button arc bottom-right covers the last pads. The "middle 80% / reeds" claim is false. Fix: controls low in the logical y 500–600 strip (always empty water) and the side gutters/safe areas; Roll/Whip side by side 64–68px; floating stick shown only while touched (catch area left ~40%, below HUD); keep the fade rule; done-item: screenshots with snake on leftmost and rightmost pads at 812x375 and 667x375, plus a measured coverage check. Don't move pads.
2. **Joystick input is wiped every frame** (B1). `update()` calls `updateKeyboardInput()` which zeroes `input.x/y` (game.js 2373, 2179–2186), discarding the stick. Fix: keyboard, stick, buttons each keep their own state, merged once per fixed step; latch "just pressed" while keeping hold-to-repeat roll (every 45 frames).
3. **Downscaling shrinks the logo; size rule misses DOM images** (B2, A10). `logoWidth = logo.width * 0.3` (game.js 1884). DOM sizes: game-over logo up to 550 CSS px, portraits 60–70px, tally icons 32px, game-over background full window. Fix: hard-code logo draw size (461 wide); target = 2× (3× for snakes and logo, per hi-DPI note) the largest drawn size in logical or CSS px; keep exact aspect ratios, never trim; backgrounds stay 1536x1024 (no upscale; the 3:2→2:1 stretch is kept).
4. **Decoding both music tracks ≈ 110 MB** (B4, A1). Fix: keep music streamed in `<audio>` through `createMediaElementSource` into the music gain; re-encode to ~128 kbps; loop points set by ear (skip intro on repeats, cut outro/trailing silence) via two-element crossfade or timed seek; only the playing track active. SFX as buffers.
5. **Definition of done not provable as written** (B5). Random spawns → no deterministic replays; Playwright can't multi-touch without CDP, can't set refresh rate; "smooth" has no number; no playwright-cli (Node scripts via npx). Fix: hook adds `ticks()`, `perf()`, `input()`, test-only `?test&god=1`; done-items reworded: wave 1 with real input; waves 2–3 with real input under god mode within 5 min; multi-touch via CDP `Input.dispatchTouchEvent`; ticks/second ≈60±2 normal and with uncapped rAF (`--disable-frame-rate-limit --disable-gpu-vsync`); wave 10 under 4× CPU throttle: avg update+render <12 ms, <5% frames >20 ms; real-phone feel checked by the person.

### Should-fix
6. **Stick drift triggers jump/drop** (P2, B11). Fix: jump/drop only past 50–60% radius and within ~35–50° of vertical; horizontal keeps small deadzone; pointer capture; release on pointerup/cancel/lostpointercapture/blur/visibilitychange.
7. **Portrait overlay would block share links** (P3). Fix: title, game-over and shared-result screens render properly in portrait; turn-your-phone only when gameplay starts in portrait. Done-item: share link at 375x812.
8. **Starts muted, so nobody hears the new sound** (P4). Fix: keep the muted default; pulse the speaker with "Sound on?" on the title until the player makes a choice (saved).
9. **No wave banner exists; spawn claim false; wave delay is real-time setTimeout** (P5, B6, B8). Fix: new code-drawn "WAVE N · 100 FROGS!" banner in logo yellow during the breather with sfx_wave; breather counted in ticks (freezes with pause); reroll a spawn x within ±80–150 px of the snake (keeps the rain).
10. **Juice scaled per frog becomes stutter and noise in a swarm** (P6, A3, B9). Fix: one hit pause per attack (2–3 ticks), none within 250 ms; one merged pop-up per attack ("+340 ×12"), max 3; shake/vibration max once per 1.5 s; per sound ~40–50 ms retrigger gap, cap 3 for hit/croak, croak replaces thwack on a kill; compressor on SFX bus; hurt/wave/gameover/best never skipped and duck others ~6 dB.
11. **0 and 1 keys are a stretch on laptops** (P7). Fix: add aliases Z/J = Roll, X/K = Whip; show both in hints.
12. **SFX lengths below generator minimum; no consistency plan** (A2). Fix: shared prompt suffix ("cartoon video game sound effect, dry, no reverb, no music, no voice"), generate 0.5–1 s, ffmpeg trim lead silence <10 ms, cut + 5–10 ms fade, loudness-normalise together (−16 LUFS, −1 dB peak); mp3 only.
13. **Game-over parade silent; sad trombone wrong mood** (A4). Fix: sfx_gameover a cheeky "wah-wah ba-dum-tss"; then title track at ~60% under the parade.
14. **Sound triggers missing; need a "plays when" list** (A5). Splash on entering/leaving water (new check where `inWater` flips); jump land-only; land on pad; combo 5/10/20/+10; frogs only croak on defeat; title snake jump plays jump; list UI taps.
15. **Touch icons low contrast; spec** (A6). Yellow #f2d33a silhouette with dark #1d3a1f outline, chunky pixel size like the kept sprites, 10% margin, transparent; Lanczos downscale; disc solid #1d3a1f ~70%; generate before mock-ups.
16. **Emoji UI glyphs clash** (A7). Replace 🔇🔊⏸📤❯↻✕ with code-drawn pixel glyphs (inline SVG/CSS) in yellow on dark green; joystick styled to match.
17. **apple-touch-icon is the 3:2 logo; favicon is an emoji SVG; maskable safe zone** (A8). Replace both links; head ~70% of frame; maskable padded onto #3f6b2a; check 32 px favicon by eye.
18. **Mock-ups by nanogen edits would misrepresent the plan** (A9). Compose in code from real screenshots plus an HTML overlay of the planned layout with the real icons.
19. **Five preloaded images never drawn** (A10, B2). effect_hit/splash/combo/death_particles, ui_combo_star (effect_grapple not loaded). Decide per file: use ui_combo_star for combo pulse and effect_hit as a short flash on a killing hit, or stop preloading; record in ASSETS.md.
20. **Fixed step misses parade, title snakes; double loop on fast restart** (B6). One rAF loop with a tick counter for game, parade and title; cancel previous rAF id before starting.
21. **Poison frog hue filter slow and unsupported in older Safari** (B7). Pre-bake 12 hues × 2 poses at load; particles via fillRect.
22. **Safe areas read 0 on iOS; 100vh; only one canvas gets DPR** (B10). `viewport-fit=cover`, `100dvh`/visualViewport, DPR on all three canvases, re-apply transform after resize.
23. **iPhone silent switch mutes Web Audio** (B12). `navigator.audioSession.type = 'playback'` when unlocking.
24. **90 Hz judder** (B13). Interpolate draw positions (prev/current) in Entity and Particle, or accept and note it.

### Nice
25. Phone pause resumes only via Resume button with a 3-2-1 countdown (P8).
26. Done-item for sound reads "after unmuting" (B).
27. turn_phone states its displayed CSS size (A).

### Round 1 outcome (refiner, checked by lead)

All 27 addressed in GAME_DESIGN.md; 24 fixed as suggested, 3 fixed with corrections (22: no canvas had DPR before, not "one"). False claims removed. Cost now forecast ~$3.50–5.50 of $20; mock-ups composed in code ($0).

New risks noted by the refiner: control strip is only ~62 CSS px at 812x375 (68 px buttons overlap ~6 px of water); stick catch area overlaps left pads (invisible until touched); poison frog hues quantised to 12; spawn reroll is per frog so huge waves still land some near the snake; title music under the parade is a small change to the feel (ask the person); loop points need a listening check; Escape pause and Z/J/X/K aliases are additions.

Decision: must-fixes were found, so a second round runs.

## Round 2 (player, builder, art & sound director)

### Must-fix
R2-1. **Streamed `<audio>` music vs gamegen's service worker on iPhone** (B1). Template sw.js ignores Range; Safari media needs 206. Fix: Range-aware sw.js (slice cached full response to 206 with Content-Range/Accept-Ranges/Content-Length; never cache.put a 206); unlock all music elements (play/pause at gain 0) on first input; pre-seek partner ~3 s before body end, wait for `seeked`, then crossfade 150–300 ms, scheduled from rAF polling `currentTime` (not timeupdate); resume AudioContext on visibility/tap; `audioState().music = {track, element, time, loops}`, test-only `__game.seekMusic(t)`; DoD: music plays with `?sw=1` after reload; music loops past first loop on the person's iPhone.
R2-2. **iPhone safe-area insets push Roll/Whip into the pad row** (P1, B2). Bottom inset ~21 px, side ~47 px; Playwright sees 0. Fix: buttons ignore `safe-area-inset-bottom` (4–6 px margin; home-indicator area takes taps); side inset only beyond the arena gutter; additionally canvas scale ≤ (H − effectiveBottom − buttonSize − 8)/500 so logical y 500 stays above the buttons; ~60 px buttons below 400 px tall; test-only `?insets=L,T,R,B` overriding inset CSS variables; coverage check at 812x375 with 44,0,44,21 and at 812x330.

### Should-fix
R2-3. **Floating stick near edges can't reach drop/full left** (P2). Clamp stick centre ≥0.8×radius from every edge and/or let base follow thumb past radius; DoD: touch 20 px from bottom-left corner then drop-through works.
R2-4. **Fade rule strobes in swarms** (P3). Fade only for the snake; ease 150 ms with ≥0.5 s hold.
R2-5. **Rotation to portrait mid-wave** (P4). Auto-pause + turn-phone overlay (unless play-upright chosen); rotating back → Pause → Resume + 3-2-1.
R2-6. **Rotation lock** (P5). Second line "Rotation lock on? Turn it off in Control Center."; Android fullscreen → `screen.orientation.lock('landscape')`.
R2-7. **Mashing at death skips game over** (P6). Ignore game-over button taps for ~0.8 s and pointers already down; Play Again nearest the Roll/Whip spot; same guard for Enter. Also (B nice) count the 1 s death delay in ticks, cancel in startGame, ignore Enter while screen==='game'.
R2-8. **Loudness normalisation can't measure short SFX; music trims lost** (A1). Normalise each on the 0.5–1 s file before cutting, tiers vs −16 LUFS (combat/stingers 0, jump/land/splash −4, click −8); move original 0.6/0.5 music trims (game.js 374–375) into per-track GainNodes, element.volume=1; DoD: roll sounds audible over wave-2 music at default sliders.
R2-9. **Splash/land hooks would fire for every frog** (A2). Snake only, in `Snake.update()` comparing previous `inWater`/onPad; ignore flips within ~10 ticks.
R2-10. **Glyph list incomplete** (A3). Full set: muted, unmuted, pause, share, parade speed, replay, close, fullscreen; replace 💫/⚡ in How to play (tiny roll icon / combo star).
R2-11. **Loop points need measurement, not listening** (A4). Tempo by onset/energy autocorrelation; loop end = last full bar before trailing silence; start = same bar position after intro; check seam loudness within 2 dB, no silence; title track's 52.6–53.6 s near-silent break must not be picked.
R2-12. **Mock-ups would start from the old phone layout; nanogen frame would redraw UI** (A5). Capture the canvas at 1200x600 mid-wave-2 (snake on leftmost, then rightmost pad), scale to the planned size inside an 812x375 frame with notch, overlay HUD/controls in HTML with real icons; any phone-in-hand frame generated empty and the mock pasted in by code.
R2-13. **DPR breaks parade/title coordinate code; title scaling model unspecified** (B3). Use cssW/cssH in parade logic, resize parade on resize; title: background "cover", logo + snakes in a uniformly scaled 1200x600 frame (contain; portrait scaled to width), hit-test via inverse transform, logo bottom edge → CSS variable positions Start.
R2-14. **Unified loop would call playTitle() every tick** (B4). Start music only on screen changes/unmute/game over; music module tracks a track id, same id = no-op.
R2-15. **Latching must keep hold behaviour for jump and whip** (B5). `action = held || pressedSinceLastTick` for all three; DoD: holding ↑ bunny-hops, holding 1 whips repeatedly as v0.6.5.
R2-16. **Perf numbers depend on rendering mode** (B6). perf() also records rAF intervals (avg, p95, % >20 ms); DoD names headed Chromium with GPU + 4× CDP throttle, judged on frame intervals.

### Nice
R2-17. App icon, turn_phone (and the touch icons) composed in Pillow from the person's own pixels (jade_idle head, jade_rolling, jade_extended silhouettes) instead of imagegen2 redraws: $0, exactly on-model (A6).
R2-18. Pitch variation skips wave/gameover/best/click; croaks ±5% (A7).
R2-19. Phone pause countdown: held inputs count from "go"; pause button cancels countdown (P7).
R2-20. Arena edges under the notch; `-webkit-touch-callout: none` on the speaker (P8).
R2-21. Poison hues baked via getImageData colour matrix, not ctx.filter; 3× size rule for game-canvas sprites; parade frogs interpolated too (B nice).

### Round 2 outcome (refiner)

Each claim was checked against `game/` and the gamegen `templates/web/sw.js` before changing GAME_DESIGN.md.

| Item | Outcome |
|---|---|
| R2-1 | Fixed. Verified: template sw.js always answers with the full cached 200, has no Range handling. Range-aware sw.js (slice cached 200 → 206; on a miss fetch the full file without Range; never cache a 206), unlock all music elements on first input, pre-seek + `seeked` + rAF-polled crossfade, AudioContext resume on visibility/tap, `audioState().music`, test-only `seekMusic(t)`, two DoD items. |
| R2-2 | Fixed (both parts). Buttons ignore the bottom inset (4–6 px margin), right offset max(8, inset); canvas top-anchored with scale ≤ (H − 5 − button − 8)/500; 60 px buttons below 400 px tall; `?insets=L,T,R,B`; coverage DoD at 812x375, 667x375, 812x375+insets 44,0,44,21, 812x330. Arena now ~725x362 at 812x375 (was planned 750x375); old "~62 px strip / 6 px overlap" text removed. |
| R2-3 | Fixed: stick centre clamped ≥0.8×radius from edges, base follows thumb past radius; corner drop-through DoD. |
| R2-4 | Fixed: only the snake fades controls; 150 ms ease, ≥0.5 s hold. |
| R2-5 | Fixed: rotating to portrait mid-wave auto-pauses with the overlay (unless upright chosen); back to landscape lands on Pause → Resume + 3-2-1; DoD added. |
| R2-6 | Fixed: rotation-lock second line; `screen.orientation.lock('landscape')` on entering fullscreen. |
| R2-7 | Fixed. Verified: `gameOver()` sets `running=false` then shows the screen after a 1 s `setTimeout`, and Enter acts whenever `!game.running`. 0.8 s button/Enter guard, pre-existing pointers ignored, Play Again rightmost, death delay in ticks cancelled by `startGame`, Enter ignored while screen is `game`. |
| R2-8 | Fixed. Verified 0.6/0.5 trims at game.js 374–375. Normalise before cutting, in tiers; trims move to per-track GainNodes, element.volume = 1; audibility DoD. |
| R2-9 | Fixed. Verified: `inWater` is set in `Entity.update()` (game.js 578), shared by frogs. Splash/land now in `Snake.update()` with a 10-tick guard; DoD "frogs entering water make no splash". |
| R2-10 | Fixed. Verified emoji in index.html (✕ 💫 ⚡ ⏸ ❯ ↻ 📤 🔇 🔊) and game.js 1658. Full glyph set listed incl. fullscreen; 💫/⚡ → roll icon / combo star. |
| R2-11 | Fixed with correction: ffmpeg silencedetect (−40 dB) puts the title break at 52.56–53.06 s, not 52.6–53.6 s. Loop points by tempo/bar measurement with a 2 dB seam check; "by ear" removed everywhere. |
| R2-12 | Fixed: mock-ups from 1200x600 canvas captures (leftmost and rightmost pad) scaled into an 812x375 frame with HTML overlay; nanogen frame generated empty, mock pasted by code. |
| R2-13 | Fixed. Verified parade uses `window.innerWidth/innerHeight` (game.js 1266) and title canvas is CSS-stretched 100%×100%. cssW/cssH + resize for parade; title cover background, contain frame, inverse-transform hit-test, logo-bottom CSS variable. |
| R2-14 | Fixed. Verified `drawTitleScreen()` calls `playTitle()` every frame (game.js 1834; today guarded only by `paused`, which breaks with two elements). Music started only on screen change/unmute/game over; same track id = no-op. |
| R2-15 | Fixed. Verified jump/whip are level-triggered (game.js 661, 677). `held || pressedSinceLastTick` for all three; hold DoD. |
| R2-16 | Fixed: `perf()` records rAF intervals; DoD names headed Chromium + GPU + 4× CDP throttle, judged on intervals. |
| R2-17 | Fixed: icon_roll, icon_whip, turn_phone and app_icon composed in Pillow from jade_rolling / jade_extended / jade_idle (sources are 673–943 px, ample). imagegen2 dropped; art direction, asset list, tools and cost updated: SFX the only generated spend (~$3.10), mock-ups $0, optional frame $0.05–0.25; total ≈ $3.10–3.40. |
| R2-18 | Fixed: no pitch variation on wave/gameover/best/click; croaks ±5%. |
| R2-19 | Fixed: inputs held at "go" count from "go"; pause button cancels the countdown; soft-lock DoD includes pausing during countdown. |
| R2-20 | Fixed: arena side edges may sit ≤ ~15 CSS px under a notch (open water only; note the last pad can touch x = 1200); `-webkit-touch-callout: none` on the speaker. |
| R2-21 | Fixed: hues baked via getImageData colour matrix (ctx.filter is the missing feature, so baking with it wouldn't help); 3× size rule for all canvas sprites (image estimate now ~2–4 MB); parade frogs interpolated. |

New risks:
- Arena on an 812x375 phone shrinks to ~725x362 to keep y 500 above the buttons (still ~1.7× today's landscape size); on short Safari viewports (812x330) it is ~617x308.
- Buttons in the home-indicator zone: iOS may occasionally treat a bottom-edge swipe as a home gesture; only the person's phone can confirm.
- Streamed-music crossfade, element unlock and SW 206 slicing on iPhone Safari can only be fully verified on the person's device; offline music for unstamped (local) copies depends on the full-file fetch on a miss.
- Code-composed icons depend on the sprite silhouettes reading well at 60–68 px; check by eye, fall back to a tighter crop.
- Mash guard (0.8 s) and auto-pause on rotation are small behaviour additions; title music under the parade is still to be confirmed with the person.

Must-fix remaining: none believed.

## Round 3 (build start, 2026-11-21): controller and Report a bug

Added for request 17 (`--controller` → gamepad, `--feeback on` → feedback on). One round, Player + Builder, on the new parts only; findings applied by the lead (small, code-checked, overlapping), not a separate refiner.

| Finding | From | Severity | Outcome |
|---|---|---|---|
| Pad presses don't unlock audio/clipboard (not activation events) | Player | must-fix | Applied: "press any key or click once" line, speaker never shows on while silent, Share shows link if copy fails |
| Pad read inside the tick, which stops when paused / off the game screen | Builder | must-fix | Applied: `pollPad()` every frame, menu vs gameplay edges |
| Volume menu (Vibration, Report) unreachable by pad; opening it mid-wave doesn't pause | Both | must-fix | Applied: Settings button on title and pause, Close button, pauses first |
| Pause is a toggle; overlay tap resumes under the form | Builder | must-fix | Applied: `pauseGame`/`resumeGame`, overlay-wide tap removed |
| Menu button leaks into play (○ resume whips, ✕ start jumps) | Both | should-fix | Applied: held-from-before rule for every menu exit |
| Focus model, starting focus, game-over Play Again | Both | should-fix | Applied: virtual ring, per-layer table |
| How to play lists a dead Ctrl+Shift+F | Player | should-fix | Applied: listed only when shown |
| Pretend pad can't test mapping/rumble; no focus in state | Builder | should-fix | Applied: state fields, test wraps getGamepads, Switch Pro names check |
| Hint for hop + attack with R1/R2 | Player | nice | Applied (cheap) |

Converged: no open must-fix or should-fix.

## Round 4 (2026-11-22): healing between waves (issue #2)

One combined Player + Builder review of the change; all 6 findings applied by the lead (small, code-checked).

| Finding | Severity | Outcome |
|---|---|---|
| No debug hooks to test the heal | should-fix | Applied: state() waveStartHealth/lastHeal; ?test setHealth, clearWave |
| "+N" vs the 90 top-up ambiguous; jump at 21 damage | should-fix | Applied: N = actual gain; HEAL_FRACTION / HEAL_TOPUP_AT in config; worked examples |
| Cliff moves from wave 4 to wave 5; state the target | should-fix | Applied: target "ends around wave 5–6" |
| Where waveStartHealth is set / heal applied | should-fix | Applied: spawnWave/spawnMultiWave only; completion block, alive only |
| Bar animation and pop-up colour need code | should-fix | Applied: existing 0.3 s slide + glow; pop-up colour, longer life, exempt from cap |
| sfx_heal wiring and masking | nice | Applied: SFX list, fixed pitch, 12-tick delay |

## Round 5 (2026-11-22): drops and power-ups (issue #3)

One combined Player + Builder review; all 8 findings applied by the lead (verified against game.js).

| Finding | Severity | Outcome |
|---|---|---|
| Long roll: held Roll = 12 s invulnerable; no extra distance (friction) | must-fix | Applied: vx 22.5, cooldown 60, 15-tick gap kept; hold test |
| Shell emptied in one tick by a swarm | must-fix | Applied: absorbed hit sets invulnerable 60 |
| Hearts worth +5 because the wave heal subtracts them; 50 hearts in late waves | should-fix | Applied: heal from waveDamage; HEARTS_PER_WAVE_MAX 6 |
| Pickups and gold frog lost under the swarm; gold vs poison hues; twinkle from particle pool | should-fix | Applied: draw order, gold bake, code twinkle, HUD mark |
| Mega whip reach/origin/timing unspecified | should-fix | Applied: centre-to-centre 200, start tick only, ring |
| Double jump edge cases (same press, touch jitter, water, drop-through) | should-fix | Applied |
| Resets and wave/run edges | should-fix | Applied |
| Test hooks for gold and timers | nice | Applied |

## Round 6 (2026-11-22): special moves (issue #5)

One combined Player + Builder review; all findings applied by the lead.

| Finding | Severity | Outcome |
|---|---|---|
| A third button above Roll/Whip can't stay below logical y 500 on landscape phones | must-fix | Applied: same row, [Special][Roll][Whip] |
| Venom's "bites half as often" does little in a crowd (bite rate capped by invulnerability); Rattle outclasses it | should-fix | Applied: envenomed bites do half damage; half jump power keeps frogs off the pads (flagged to the designer) |
| Spit via hitEnemy = knockback + score bomb; cone underspecified | should-fix | Applied: venomHit, no knockback, combo once per spit, kills-only score, exact cone |
| Rattle rules vague (catch, flee, timers, knock-off) | should-fix | Applied |
| Tint/drips on hundreds of frogs: perf and strobing | should-fix | Applied: baked tint, staggered pulse, drip cap, reduce-motion |
| Cooldown dimming vs fade rule; hold behaviour; chip jumping; loudness tier | should-fix | Applied |
| Balance proof too noisy; no direct proofs | should-fix | Applied: ?seed, 12 paired seeds, spawnFrog proofs |
| Hint bar width at 800x600 | nice | Applied: measured check |

## Issue #7 (Long roll rework): one round, player + builder

Player (6): starts slower than a normal roll → start 15, ease to 9 (applied); jump-and-roll eats the hop → a rising start is the hop (applied); skimming passes under frogs on pads → reach 35 px up while skimming (applied); hop not taught → "JUMP TO HOP!" on the first 2 pickups + a tip (applied); shake on every bounce → first bounce only (applied); power level fine (noted).
Builder (8): hold gravity in Snake, not Entity.update (applied); decide long roll once in startRoll (applied); explicit wall bounce + re-clamp x on width restore (applied); hits every tick at steady speed → one hit per frog per pass (applied); pad snaps step the line up, spray keyed on the swim line (accepted / applied); same-tick jump+roll and hop landing rules (applied); speed constant naming (applied: LONG_ROLL_SPEED*); resets and trail recorded per tick (applied; a new Snake each run starts clean).
