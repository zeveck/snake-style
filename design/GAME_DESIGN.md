# Snake Style

*Roll, whip, survive the swarm.*

## Pitch

Pick Jade or Blaze and hold a swamp full of lily pads against ever-bigger waves of leaping frogs: 5, then 100, then a thousand. Roll through them, whip them off the pads, chain hits for combos, and when the swarm finally wins, watch every frog you beat parade past. This finish keeps the game exactly as it plays now. It makes it playable and big on a phone held sideways, gives every action a sound, and tidies the rough edges.

## Settings

- Platform: both. Desktop keyboard as now; phones with touch, landscape first.
- Target: web (plain HTML and JavaScript, no build step), in `game/`.
- Scope: small. A finish at leeway "little": no new levels, enemies, characters or mechanics.
- Budget: $30 for generated art and audio (raised from $20 when the build started; $0 was spent on the shared design's mock pictures).
- Controller: yes (a PS5 DualSense by USB or Bluetooth, Xbox and others too). See "Controller" under Controls.
- Report a bug: on (Ctrl+Shift+F, and a button in the pause and settings menus). It needs a public repo; this one is private, so until it goes public the button and shortcut stay hidden (built in and tested anyway).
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
  - No wave banner and no "Sound on?" nudge (the person's call: starting muted is normal, and the HUD already shows the wave).
  - Extra keys Z/J = Roll and X/K = Whip, because 0 and 1 are a stretch on laptops. 0 and 1 still work.

## The player's fantasy

A small, cocky bayou snake with a lot of style, holding the swamp against a frog apocalypse, then taking a victory lap through the numbers.

## Core loop

- **10 seconds:** hop between bobbing pads, roll into a frog or whip one off a pad, dodge the counter-leap, keep the combo alive.
- **1 minute:** a wave. Clear every frog, a 2-second breather, the next wave lands bigger.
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

### Controller (new)

The whole game plays from a controller alone, title to parade and back. Buttons by position, shown with the last-used controller's own names (PlayStation ✕ ○ □ △ drawn as code shapes, never text; Xbox A B X Y and anything unknown; Nintendo by position as gamepad.md says).

| Action | Controller (PlayStation / Xbox) |
|---|---|
| Move left / right | left stick (dead zone 0.25 by length) or d-pad |
| Jump | ✕ / A, or d-pad up (hold bunny-hops, like ↑) |
| Drop through pad / dive | d-pad down, or left stick down past 0.7 within 40° of straight down |
| Roll | □ / X, or R1 / RB (hold repeats every 45 ticks) |
| Whip | ○ / B, or R2 / RT (past 0.5; hold repeats every 60 ticks) |
| Pause / resume | Options / Menu (resumes at once, like P on desktop) |
| Mute | Create / View |

Stick up never jumps (a slightly-up push while running mustn't hop). Hint bar and How to play on a controller: "Move L-stick · Jump ✕ · Roll □ / R1 · Whip ○ / R2", with the tip "Hold ✕ to hop and use R1 / R2 to attack at the same time."

**Reading it.** `pollPad()` runs once per animation frame on every screen and in every state (title, play, paused, countdown, game over, form open), never inside the gameplay tick. It keeps button states and makes two kinds of edges: menu edges, used at once by the top focus layer; and gameplay edges, which build up (`pressedSinceLastTick`) until the next unpaused tick uses them, so a press on a frame with no tick is never lost. First connected pad only.

**Menu buttons never leak into play.** A pad button that a menu used, or that is held when play starts or resumes (Start, Play Again, Resume, closing the form or settings), counts for nothing in play until it's released: no edge, not held. The same rule covers Enter/Space/P for keyboard. A controller player on a touch device resumes at once like desktop (the countdown is for touch input only).

**Focus.** A virtual focus ring (not DOM `.focus()`, so arrow keys never also nudge a slider or pick a snake): each layer is an ordered list of elements; hidden ones are skipped; the focused one gets a bright yellow #f2d33a outline; ✕ calls `element.click()`; ○ is back. Stick/d-pad moves it (first move at once, repeat after 350 ms, then every 120 ms). The ring is shown only while the pad is the last input. Keyboard and mouse behave as today. When a layer closes, focus returns to what opened it.

| Layer | Items, in order | Starts on | ○ (back) |
|---|---|---|---|
| Title | Jade / Blaze row (left/right picks, as now), then up/down to Start, How to play, Settings | Start | — |
| How to play (open) | Close (d-pad up/down scrolls the text) | Close | close |
| Settings (the volume menu) | Overall, Music, Sound FX sliders (left/right adjusts by 5), Vibration on/off, Report a bug (when shown), Close | Overall | close |
| Pause | Resume, Settings, Report a bug (when shown), Return to Title | Resume | resume |
| Game over | row 1: parade speed, parade replay; row 2: Share, Return to Title, Play Again (left/right within a row, up/down between rows) | Play Again (after the mash guard) | nothing (a whip-mash never leaves the screen) |
| Turn-your-phone overlay | Play upright anyway | that | — |

**Settings everywhere.** A "Settings" button on the title and on the pause screen opens the volume menu as a layer, which gains a Close button. Right-click / long-press on the speaker still open it. Opening it during a wave always pauses first (through `pauseGame`).

**Sound needs a key or a click once.** Browsers don't count controller presses as permission to play sound (the activation events are key, mouse and touch only), and the same goes for Share's clipboard. So: when Create (mute) or Start is pressed by pad while the AudioContext can't be unlocked yet (`navigator.userActivation.hasBeenActive` false), the title and pause show a small line "Press any key or click once to turn on sound", and the speaker stays muted (it never shows "on" while silent). Share picked by pad shows the link on screen (selectable) if copying fails.

- The game-over mash guard (0.8 s, and anything already held) covers pad buttons too.
- "Press any button" shows beside "Press Enter" on the title until a controller has been seen.
- Prompts switch to keys the moment a key is pressed, and back to the pad when it's used: whatever was touched last.
- Unplugged mid-wave while the pad was the last input: pause with "Controller disconnected" on the pause screen; the line clears on reconnect or any key.
- Rumble: a short one on getting hurt and on a boss frog defeat, sharing the 1.5 s limit with screen shake; a "Vibration" on/off toggle in Settings, saved (it also covers phone vibration).
- A How to play note when the pad's `mapping` isn't `'standard'`: "Controllers work best in Chrome or Edge."
- `__game.state()` gains `input: 'keyboard' | 'touch' | 'gamepad'`, `padId`, `focus: {layer, id}`, `vibration`, and `rumbles` (a count).

### Pausing (one way in, one way out)

`pauseGame(reason)` does nothing if already paused; otherwise it pauses, keeps the last game frame, calls `gameReport.snapshot()`, and shows the pause screen. `resumeGame()` does nothing while the bug form is open, then hides the pause screen, calls `gameReport.resumed()`, and (touch only) runs the countdown. P, Escape and Options call a toggle made of these two; blur, visibility, rotation, disconnect, Settings during a wave and the report shortcut call `pauseGame`. The old "tap anywhere on the pause screen resumes" goes: on phones the Resume button does it (taps on Settings, Report or Return to Title never resume).

### Report a bug (new)

- gamegen's bundled gh-feedback form (`game/vendor/gh-feedback.js`, `report.js`), dark theme, accent #f2d33a, in the game's font. `setup({ game: 'Snake Style', key: 'snakeStyle', visibility: 'on', state, pause: pauseGame, grab, releaseAll })`.
- "Report a bug" button in the pause menu and in Settings, styled like the other buttons, in the focus lists. Never over the play area. Picking it from Settings during play pauses first.
- Ctrl+Shift+F opens it from anywhere (the game doesn't use Ctrl or Shift).
- Only shown once the repo is public (it files issues in the game's repo from the player's own GitHub account). How to play lists "Ctrl+Shift+F: report a bug" only when `gameReport.shown()`, checked as it opens: no dead shortcut on screen.
- While the form is open, the game's keys, pointers and touches return first thing, and the pad only watches ○ / B, which closes the form (the game stays paused, and that press counts as held-from-before).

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
- When gameplay starts in portrait, or the phone is rotated to portrait mid-wave: the game auto-pauses and shows an overlay with the `turn_phone` picture (shown at 128 CSS px), "Turn your phone / sideways to play" (always broken after "phone", so "play" never sits alone on a line), a smaller second line "Rotation lock on? / Turn it off in Control Center." (broken after the question), and a quieter "Play upright anyway" button. Rotating back to landscape mid-run lands on the Pause screen (Resume → 3-2-1). If "Play upright anyway" was chosen (remembered), no overlay: the swamp spans the width, centred between the HUD and the touch controls (moved from the top in the polish pass), and the stick and buttons sit below it.

### The title and game-over screens on phones

- Title: logo at its true proportions (no squashing), both snakes beside it, a big Start button under the logo (never overlapping it), a "How to play" panel that opens on demand with the touch controls explained.
- Game over: everything fits a landscape phone without scrolling: logo smaller, score and best side by side, the frog tally in one row, the three buttons in one row with Play Again rightmost (nearest where the Roll/Whip thumb rests).
- Mash guard: game-over buttons (and Enter) ignore input for ~0.8 s after the screen appears, and ignore pointers that were already down when it appeared.

## Structure and difficulty

Unchanged. Endless waves with the original counts: 5 → 100 → 150 → 200 → 250 → 300 → 400 → 500 → 750 → 1000, then +250 a wave up to 2000. Poison dart frogs from wave 4, medium from 3, boss frogs from 6, as now. Wave 1 is the gentle lesson; wave 2's swarm is the real game (confirmed as intended). `?wave=N` and `?multiwave=N` stay for testing.

One small fairness fix that keeps the balance: today every frog of a wave spawns at a random x across the width at y = 100 (game.js ~2321), so some land on the snake. New: a spawn x within 100 px of the snake's centre is rerolled once to a random x outside that band. The "rain" look and counts are unchanged. Same rule in `spawnMultiWave`.

The 2-second breather between waves becomes 120 ticks counted in the update (today it's a `setTimeout` that keeps running while paused).

**Healing between waves: removed (request 48).** Issue #2 added a heal at each wave clear (half of what the wave cost, topped up to full at 90+), later shown with a "+N HEALTH" pop-up, sparkles and a "+N" by the health bar. Once hearts, power-ups, the special moves and the time bonus were in, the designers decided it wasn't needed, and it was taken out completely: its settings, state, code, pop-ups, `sfx_heal` and the How to Play tip. Health now only comes back from hearts. `game.waveDamage` stays, for the balance logs, and `__game.setHealth(n)` / `__game.clearWave()` stay as test hooks.

## Drops and power-ups (issue #3)

The designers' pick ("package 2"): hearts for steady killing, and one gold frog a wave whose drop gives a short power-up. All numbers live in `config.js` (`DROPS`), to tune after play. (Revised after review round 5.)

**Hearts.** Every 40th frog defeated in a run (a run-wide counter, not per wave) drops a heart where it fell. It falls like a frog and rests on a lily pad or the water surface, bobbing, for 6 s (blinking in the last 2 s), then fades. The snake picks it up by touching it: +10 health (never above 100), a bright green "+10", a short green glow on the health bar, `sfx_heart`. At most 3 hearts on screen; a 4th replaces the oldest. A roll through 40 frogs still drops only one heart per 40 kills, so a swarm never becomes a heart shower. Late waves are huge (2000 frogs would be 50 hearts), so at most `HEARTS_PER_WAVE_MAX` = 6 hearts drop per wave (the kill counter keeps counting; it just skips drops past the cap). The run-wide kill count is `game.defeatedFrogs.length`. A heart is always worth +10. Hearts are the only way to get health back.

**The gold frog.** From wave 2, one frog of each wave is gold (in a `?multiwave` batch, one per wave in the batch). It's a normal frog of whatever type the wave rolls, with double health. Gold wins over poison: a gold poison frog uses the gold bake, and poison hues within ±30° of gold are re-rolled so no ordinary frog looks gold. The gold tint is baked at load in `bakeHues()` for the 4 types × 2 poses (own cache key, `gold|<sprite>`). It is drawn after every other frog, with a code-drawn pixel 4-point twinkle (white and #f2d33a with a dark outline, like the player chevron; not from the particle pool) cycling at it. While it's alive, a small gold frog mark shows beside the wave counter in the HUD. It counts as a kill and scores as usual. When it's defeated it drops a power-up orb: a gold-ringed badge with the power-up's icon, which bobs for 8 s (blinking in the last 2 s). Which one is weighted: Long roll 30, Shell 30, Mega whip 30, Double jump 10.

**Power-ups.** Picking one up shows its name as a big gold pop-up ("LONG ROLL!") with `sfx_powerup`, and starts a 12 s timer (720 ticks; pausing pauses it). One at a time: a new one replaces the current one and restarts the timer. When 2 s are left, the HUD chip blinks; at the end, a soft "pop" (`sfx_powerdown`).
- **Long roll** (reworked for issue #7, which said the old one "gets stuck on lily pads": it set `vx` once and let friction eat it, so rolling off a pad it dropped into the water after ~75 px and spun on the spot; in the water it went ~45 px): a fast cannonball that keeps going. Whether a roll is a Long roll is decided once, in `startRoll` (the power ending or being replaced mid-roll changes nothing).
  - **Speed:** starts at 15 px/tick (as fast as a normal roll) and eases (×0.88) to a steady 9 that friction never eats, for 40 ticks: ~375 px, the same on a pad, in the water or in the air (a normal roll is ~99 px). Invulnerable for the 40 ticks; cooldown 55, so the 15-tick vulnerable gap between held rolls stays and holding Roll among frogs still loses health.
  - **Holds its line:** while it holds a line, the snake zeroes `vy` and counts as grounded before `Entity.update` (so no gravity; `Entity.update` is unchanged and the frogs are untouched). It rolls straight off a pad and across the gap, over or through the next pads (the pad landing window can step it up a few px onto a slightly higher pad: accepted), and skims along the water's surface from the water. Started in mid-air while falling, it shoots straight across at that height. When it ends, normal physics take over (over a gap, the snake drops).
  - **Hop mid-roll:** a fresh jump press (key, re-armed stick, controller button) during it hops once per roll (`vy = −PLAYER_JUMP`, from the water too, so it can bounce up onto a pad), still rolling; gravity acts until it lands on a pad or the swim line (`vy` 0 there), and from there it holds the new line. A roll started on the way up (jump and roll together, or roll just after a jump) keeps that rise as its hop. Only a roll started on a pad or the water has a hop: one started in mid-air can't hop (or held rolls could climb off the top of the screen, hop by hop). A puff (or a splash, from the water) and the jump sound at 1.15 rate.
  - **Bounces off the arena's edges:** at a wall it reverses (facing flips) instead of grinding to a stop, with `sfx_land`; a small screen shake (2) on the first bounce of a roll only.
  - **Hits:** 25 with the knock-back in the direction it's now rolling, once per frog per pass (a bounce starts a new pass), so the steady roll doesn't bulldoze one frog for a dozen hits. Skimming the water, its hit box also reaches 35 px up, to the frogs on the pads above it.
  - **Looks different from a normal roll:** 4 fading gold ghosts of the spinning ball (positions recorded once a tick in update; cleared at every roll's start and end), and a spray of drops every 3 ticks while skimming the water line. Reduced motion: no ghosts.
  - **Taught:** the first 2 pickups in a run show "JUMP TO HOP!" under "LONG ROLL!"; How to play's tips get "Long roll: a fast roll over water and pads; jump to hop mid-roll!"
  - The normal roll is unchanged.
- **Shell:** the next 3 hits do no damage. An absorbed hit runs the normal hit path without the damage: `invulnerable = 60`, the usual blink, `sfx_shell` instead of hurt, no shake, no hurt rumble. So the 3 pips last at least 3 s of contact, and a crowd can't empty them in one tick. The check comes after the `invulnerable > 0` early return (roll invulnerability never uses pips); `&god=1` wins over it. A ring around the snake shows 3 pips that empty. It ends after 3 hits or 12 s, whichever first.
- **Mega whip:** hits every frog whose centre is within `MEGA_WHIP_REACH` = 200 of the snake's centre, both sides, on the start tick only (like the normal whip, which stays exactly as it is, corner quirk included). A ring of that radius around the snake's centre fades over the 20 whip ticks, and the tongue sprite shows mirrored on the other side too. It can hit hundreds of frogs: the existing per-attack limits apply (one hit pause, one score pop-up, at most 3 croaks), and particle bursts stop at the pool cap.
- **Double jump:** once per airborne spell, when the snake was already in the air at the start of the tick (`!onGround && !inWater && state === 'idle'`), on a fresh jump press that is not the press that started the jump (one tap from a pad is one jump; holding ↑ bunny-hops exactly as before). Usable after a water jump once it has cleared the surface. Reset on landing on a pad or the water. It uses the normal jump strength, clears `droppingThrough`, puffs a few particles under the snake and plays the jump sound pitched up. Not while rolling or whipping. Touch stick: a new up-press counts only after the stick has come back below 40% of the radius (hysteresis), so a resting thumb never fires air jumps.

**HUD.** A small power-up chip under the player panel (touch, desktop and portrait layouts): the icon, a ring that empties over the 12 s, and the name on desktop. Never over the arena's play band on phones (it sits in the HUD strip).

**Edges of a wave and a run.** `startGame()` resets `pickups`, `power`, `shellHits`, `waveDamage`, the hearts-this-wave count and the HUD chip (so Play Again, Return to Title, `?wave` and `goToWave` start clean). Pickups and the current power carry across waves, and the power timer keeps running in the 2 s breather (the designer's 12 s); pause and hit pause freeze it. Nothing is picked up while dying. The pickup check runs after the snake's update and before the frogs'. Pickups are drawn after all frogs and particles, with a dark outline and the 2 s blink. The "+10" and "LONG ROLL!" pop-ups are kept (`keep: true`) so the 3-pop-up cap never drops them; the power-up name is white with a gold outline, so it doesn't read as score.

**Controls.** Nothing new to press: pickups are touched; double jump is the jump input (key ↑/W, ✕/A or d-pad up, or the touch stick pushed up again after returning past the jump threshold). Input gains `jumpPressed` (a fresh press this tick, from keys, touch and pad edges) for the double jump.

**Art and sound.** The heart and the four badges are drawn in code (Pillow) in the game's style (chunky pixels, dark outline, the yellow/green UI): the heart as pixel art; Long roll from `jade_rolling` with speed lines, Shell as a ringed bubble, Mega whip from `jade_extended` with a double arc, Double jump from `jade_jumping` with two chevrons. New sounds (audiogen): `sfx_heart` (soft bubbly "bloop", −4 dB tier), `sfx_powerup` (sparkly rising flourish, combat tier), `sfx_powerdown` (soft deflating "pop", −8 dB), `sfx_shell` (bright glassy clink, combat tier).

**Target.** Runs last a little longer and get a few "big moment" swings a wave; wave counts and frog damage are unchanged.

**Test hooks.** `state()` adds `kills`, `power: {id, ticksLeft}`, `shellHits`, `pickups: [{kind, x, y, ticksLeft}]`, `gold: [{x, y, type, health}]`, `waveDamage`, `heartsThisWave`, and `player.rollTicks` / `player.invulnerable`. Under `?test`: `__game.givePower(id)`, `__game.dropPickup(kind, x, y)` (`heart` or a power-up id), `__game.killGold()` (through the normal path), `__game.rollDrops(n)` (returns counts, to check the 30/30/30/10 weights).

**Proof (definition of done for #3).** Long roll (issue #7): holding Roll for 5 s among frogs still loses health; one Long roll travels ~375 px from a pad, from the water and from mid-air, never stalls, crosses gaps without dropping, hops once on a fresh jump press, and bounces off both walls. Shell: 3 frogs touching at once take one pip, not three. One tap of ↑ from a pad under Double jump is one jump; a second tap in the air is the double jump; holding ↑ bunny-hops. Pickups and the gold frog are visible in a wave-5 screenshot. Play Again starts with no power, no pickups. Wave-1 bot replay and a whole run to game over still pass; ticks 60/s; perf at wave 10 no worse than before.

## Special moves (issue #5)

Each snake gets one rare special move on its own button: something you fight normally while waiting for, not your go-to attack and not a "smart bomb". All numbers live in `config.js` under `SPECIAL`, to tune after balance runs. (Revised after review round 6.)

**Jade: Venom spit.** From `state === 'idle'` (on a pad, in the water or in the air). The cone's origin is the snake's centre, its direction `this.facing`; a frog is in it if `dist ≤ VENOM_RANGE` (250) and `atan2(|dy|, dx·facing) ≤ VENOM_HALF_ANGLE` (35°), measured centre to centre. Each frog in the cone goes through `venomHit(frog)`: `frog.takeDamage(VENOM_DAMAGE)` (10; kills only frogs already at 10 or less) and `envenomed = VENOM_TICKS` (240, 4 s; a new spit refreshes it). No knockback: frogs keep their current motion, so mid-air frogs finish their arc. The combo goes up once per spit (not per frog); score comes only from kills, through the normal per-attack path (`onAttackHit`), so the spit is never a score bomb. The per-attack limits apply: one hit pause only if something died, at most 3 croaks, no per-frog hit burst (the droplet fan is the feedback).

**Envenomed frogs** for 4 s:
- hop at half horizontal speed and **half jump power**, which keeps small frogs from reaching the pads from the water (their peak drops from about 64 to 16 px), so venom thins the crowd around you;
- bite on a timer that counts at half speed, and **their bites do half damage** (rounded up). The snake can only be bitten once a second anyway, so the half damage is what makes venom help in a crowd (designer to confirm: an addition to the agreed numbers, in the spirit of "bite at half speed");
- are drawn from a pre-baked purple-tinted copy of their sprite (`venom|<key>` in the sprite cache, baked at load for every frog key: normal, gold and the 12 poison hues, both poses; no `ctx.filter`). The pulse swaps between normal and tinted about twice a second, each frog's phase staggered by its id, so a crowd shimmers instead of strobing; no pulse under reduced motion (steady tint instead). Green drip pixels: at most one new drip per envenomed frog every 20 ticks and about 120 on screen, drawn with `fillRect`. Poison dart frogs keep their colours; their own purple never pulses or drips.
- The spit (code, not the particle pool; redrawn after play feedback that the first version read as "a shower of digital squares"): a faint purple-green mist fills the cone for about 0.4 s, showing exactly where it reaches; three wobbly glossy jets (one long, two short) leave her mouth, each led by a round purple-tipped blob and sagging under gravity; round droplets break off and arc down; each frog it hits gets a small goo splat as the venom arrives; a "SLOWED ×N" pop-up says what happened. Envenomed frogs drip round venom drops and give off small rising bubbles, on top of the purple pulse. `sfx_venom`; Jade shows her whip pose (mouth open) for 20 ticks.

**Blaze: Rattle.** From `state === 'idle'`. On the start tick, every frog whose centre is within `RATTLE_RADIUS` (220) of Blaze's centre is caught; three sound waves (dark-outlined yellow and orange rings) ripple out from his tail one after another over about 0.7 s; they are only the picture. A caught frog gets `fleeing = RATTLE_TICKS` (240, 4 s; was 2 s, which play showed was too short to matter) and one forced jump away from Blaze, now if grounded or on its next landing, with its own jump power (halved if envenomed) and the usual 2–5 px/tick spread times `RATTLE_FLEE_SPEED` (1.8: they scatter visibly); within 60 px of the arena's left or right edge it jumps toward the centre instead. After that it keeps hopping away, every 10–30 ticks instead of the usual 40–100. While fleeing it never bites and its bite timer doesn't count (so they don't all bite at once when it ends). Knock-off: only when Blaze is standing on a pad; frogs standing on that same pad (centre over it) get `droppingThrough = true`, `vy = −6`, `vx = 4` away from Blaze, and fall into the water through the existing drop-through path. No damage. Blaze's tail shakes (his idle pose with a quick code wiggle at the tail end for about 0.7 s) and `sfx_rattle` plays. Every scared frog shows a chunky yellow "!" above it for as long as it can't bite (blinking in its last third of a second), and trembles for the first 0.4 s (no tremble under reduced motion). (The first version's white motion ticks read as noise.)

**Cooldowns.** Venom `VENOM_COOLDOWN` 960 ticks (16 s; tuned from 12 s after the balance runs: +1.08 waves vs the rattle's +0.67 at 12 s, +0.75 at 16 s); Rattle `RATTLE_COOLDOWN` 600 (10 s). Ready at the start of a run; count only while playing (pause and hit pause freeze them); keep running in the wave breather; reset on Play Again. A special fires on a fresh press only (holding the key never repeats it); a press in the last 15 ticks of the cooldown is kept and fires when ready. A press while recharging plays a soft "not yet" click (once per press, at most once a second).

**Controls.** Keyboard C or 2. Controller △ / Y (top face button). Touch: a third round button in the **same row** as Roll and Whip, to their left: [Special][Roll][Whip], right-aligned, 8 px gaps, same size, same bottom and right offsets (it ignores the bottom inset like the others; right = `max(8px, safe-area-inset-right)`). That keeps every control below logical y = 500 and the left 40% free for the stick; the special being the farthest reach means it isn't hit while mashing Whip. In "Play upright anyway" it may stack above the pair, where there's room. Icons (code, from the snakes' sprites, `ui/icon_venom.png`, `ui/icon_rattle.png`), label "Venom" / "Rattle". The hint bar and How to Play name the move for the chosen snake (keys shown as "C" alone if the bar is tight at 800x600).

**The cooldown ring.** On the touch button: a ring that fills clockwise while recharging; the disc background and the icon darken while recharging (not `opacity`, which stays the fade rule's alone); when ready, the ring flashes gold once and a "ready" ping plays (`sfx_click` at rate 1.5 on the −8 dB tier, gain 0.25). On desktop and controller: a small chip with the same ring and the key/button name, in a fixed slot first in the player panel (the power-up chip comes after it, so nothing jumps when a power starts or ends).

**Interactions.** Venom and power-ups stack. Gold frogs can be envenomed or scared like any frog. Venom and fleeing end at Play Again.

**Balance target and proof.** `?seed=N` seeds `Math.random` for spawns and frog AI (test only), so runs are repeatable. 12 paired seeds per snake, each played from New Game by the bot with real keys (`tools/bot-keys.js`, extended to fire the special when ready) with and without the special: report the mean wave reached (with its spread), damage taken per wave and specials used per wave. Target: each snake gains roughly 0.3–0.8 waves and the two gains are within about 0.3 of each other; if not, tune the cooldowns (and, if needed, venom's bite reduction) in config and re-run.

**Direct proofs** (under `?test`, with `__game.spawnFrog(type, x, y)` and `__game.readySpecial()`): a frog behind Jade or outside 35° / 250 isn't envenomed and one inside is, with 10 less health; an envenomed small frog in the water can't reach a pad; an envenomed frog's bite does half damage; a fleeing frog within 35 px for 120 ticks never bites; a frog on Blaze's pad ends in the water and one on another pad doesn't; cooldowns freeze in pause and hit pause, count 60 per second and reset on Play Again; holding C fires once; the touch buttons measured below logical y = 500 or in a gutter at 852x393, 667x375, 812x375 with `?insets=44,0,44,21`, and 812x330; the hint bar fits at 800x600 for both snakes and both hint sets; wave 10 with one spit and one rattle stays inside the perf budget.

**Test hooks.** `state()` adds `special: {id, ready, ticksLeft}`, counts of `envenomed` and `fleeing` frogs, and `seed`. Under `?test`: `__game.readySpecial()`, `__game.spawnFrog(type, x, y)`.

**Art and sound.** `sfx_venom` (a wet hissing spit) and `sfx_rattle` (a dry rattlesnake-tail rattle), audiogen, combat tier. Button icons, spit, ring, tints and drips in code.

## Bonus timer (issue #6)

From **wave 3** on (not waves 1–2), each wave gets a bonus timer. Running out costs nothing; the wave just gives no bonus. Clearing the wave with time left scores `BONUS_PER_SECOND × seconds left` (rounded to whole seconds, no extra wave multiplier: later waves give more time, so a quick finish there pays more by itself).

**Time limit per wave** (`config.js`, `BONUS`): `limit = BASE_SECONDS + PER_SQRT × √(frogs / 100)` with BASE 20 and PER_SQRT 10: wave 3 (150 frogs) 32 s, 4: 34 s, 5: 36 s, 6: 37 s, 7: 40 s, 8: 42 s, 9: 47 s, 10: 52 s, 2000 frogs: 65 s. A `?multiwave` batch uses the batch's total frog count. Set from measured clear times (`.gamegen/wave-times.json`, the #5 balance runs): the bot's median clear finishes with about 1–3 s left at waves 3–6, its fastest with 15 s (a third to a half) left, so an average run just beats the clock and a strong one finishes with a good bit left.

**Timing.** Starts when the wave's frogs land (with `spawnWave`/`spawnMultiWave`), counts play ticks only (pause and hit pause freeze it, the breather doesn't count because it starts with the next wave), stops on the tick the last frog dies. Nothing when the snake dies. Resets on Play Again.

**Showing it.** A thin bar under the wave counter in the HUD (every layout; never over the arena's play band on phones), with the seconds left: yellow, then amber under 50%, red under 20%; it shows "0" and greys out when it runs out (no alarm sound, nothing punishing). On clearing with time left (revised after play feedback that it was easy to miss): the bar drains to zero over 0.8 s while a big "TIME BONUS +N" counts up just under the wave box (the box keeps the cleared wave's number until it finishes), soft ticks as it counts, the chime when done; then (kept, the power-up name style) and `sfx_best`-style flourish at low gain, or reuse `sfx_combo` (no new sound). Waves 1–2 show no bar.

**Bonus size.** `BONUS_PER_SECOND` chosen so a strong finish (a third of the time left) is worth about 20–25% of a typical wave 3–5 score, measured from a few seeded runs' per-wave scores; round to a clean number. The game-over screen's score includes it (no separate line needed); the share link is unchanged.

**Test hooks.** `state()` adds `bonus: {active, limit, left}` and `lastBonus`. Under `?test`, `__game.setBonusLeft(seconds)`.

**Proof.** Waves 1–2 have no bar; wave 3's limit is 32 s; pause freezes it; clearing with time left adds exactly `BONUS_PER_SECOND × left` to the score and shows the pop-up; running out shows 0, greys the bar and the game carries on normally; Play Again resets; the HUD bar fits at 1280x720, 800x600, 852x393, 667x375 and upright with the text scanner clean; wave-1 bot replay and a whole run still pass.

## Win, lose and progress

- Health: 100 at the start of a run; only hearts give it back.
- Lose: health 0, then the game-over screen with the parade (unchanged). The 1 s delay before it (today a `setTimeout` in `gameOver()`) becomes 60 ticks, cancelled by `startGame()`; Enter is ignored while the screen is still `game`.
- No win: it's a score chase.
- Saved (localStorage, key `snakeStyle`, versioned JSON): best score, best waves, the last snake picked, mute and volumes (the existing `snakeStyleAudioMuted` / `snakeStyleVolumes` keys are read once and moved in), and the portrait "play anyway" choice. Reads are wrapped so a bad value never breaks the game.

## Screens

- **Title:** logo, Jade and Blaze (selectable), Start, best score, How to play (collapsible), Settings, speaker. Fixed: Start no longer overlaps the logo; the logo never squashes.
- **How to play:** controls for the device you're on (keyboard or touch), tips. Text otherwise unchanged; the 💫 / ⚡ bullets become a tiny roll icon and `ui_combo_star`.
- **Gameplay HUD:** as above on touch. Desktop keeps today's layout and keyboard hint bar.
- **Pause:** "PAUSED", Resume, Settings, Report a bug (when shown), Return to Title (see "Pausing"). Music pauses. On phones, Resume starts a 3-2-1 countdown (ticks, ~0.5 s each) before play continues; inputs still held at "go" count as held from "go" (no stale latches); the pause button during the countdown cancels back to Pause. Desktop resumes at once with P/Escape, as now.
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
| Whip | sharp cartoon whip crack with a short whoosh (issue #1: a crack, not a slurp) | whip starts (each repeat while held) |
| Roll | spinning whoosh | roll starts (each repeat while held) |
| Hit frog | cartoon thwack | an attack hits but doesn't defeat |
| Frog defeated | short squeaky croak, pitch per type (boss deeper) | a frog is defeated (frogs make no other sound) |
| Splash | small water plop | the **snake's** `inWater` flips either way, checked in `Snake.update()` against the previous tick (not in `Entity`, which frogs share, game.js ~578); flips within ~10 ticks of the last are ignored |
| Jump | springy boing-lite | snake leaves the ground or water by jumping; also a title snake's jump |
| Land on pad | soft leafy pat | the snake goes from not on a pad to on a pad (same check and 10-tick guard as splash) |
| Player hurt | snake hiss + thump | snake takes damage |
| Wave start | swampy horn / bullfrog swell | the next wave starts (after the breather; no banner) |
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
- **Game loop:** one `requestAnimationFrame` loop for everything (game, parade, title snakes). Today `update()` runs once per drawn frame (so 120 Hz plays twice as fast), the title and parade run their own rAF loops, and `startGame()` starts another `gameLoop()` each time. New: a fixed 60-ticks-a-second step with an accumulator (feel at 60 Hz unchanged), gaps clamped to 5 ticks, a global tick counter, the previous rAF id cancelled before any restart, auto-pause on `visibilitychange`/blur. All timers that affect play (wave breather, death delay, countdown, hit pause) count ticks, not `setTimeout`. Music is never started from the loop: only on screen changes, unmute and game over (see Audio).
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

- **Effort:** no new content. One game screen re-laid out for phones (plus title, pause and game-over fitted to phone sizes, portrait included), a portrait overlay, an input rewrite for touch, Web Audio for effects plus streamed music routed through it with measured loop points, a Range-aware service worker, saving, install/offline, image shrinking, icons composed from the person's sprites, a single fixed-timestep loop with interpolation, pre-baked hues. Riskiest: the swarm's frame rate on phones; touch controls in a narrow strip next to iPhone insets; streamed music and crossfades on iPhone Safari (only checkable on the person's phone); keeping every quirk and the feel exactly the same after the timestep change.
- **Cost (forecast):**
  - 13 sound effects × ~2 tries × ~$0.12 ≈ **$3.10** (the only generated spend)
  - Icons, turn-phone and app icon composed in code from the person's sprites: **$0**
  - Mock-ups composed in code from captures: **$0**. Optional empty nanogen phone-in-hand frame ≈ **$0.05–0.25**
  - Controller and Report a bug: code only, **$0**
  - **Total ≈ $3.10–3.40 of $30.**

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
- [ ] Controller (pretend pad, gamepad.md): wave 1 played and the whole loop title → game → pause → Settings → game over → title by controller alone, checked with `state().focus`; starting focus per the table; PlayStation, Xbox and Switch Pro (`057e`) names drawn correctly; prompts switch with the last input; unplugging pauses with the message; resuming with ○ or Options and starting with ✕ give no whip or jump (`__game.input()`); with only the pad, sound stays muted with the "press any key" line; a non-standard `mapping` (test wraps `getGamepads`) shows the Chrome/Edge note; rumble calls counted through a stub `vibrationActuator`, none with Vibration off.
- [ ] Report a bug: hidden with an empty repo (no button, no shortcut, not mentioned in How to play); with a test repo set, opens from the pause menu (mouse, keyboard, controller) and Ctrl+Shift+F, keys don't reach the game while typing, ○ closes it, never opens during play, fits a phone.
- [ ] Real-phone checks by the person: touch feel, sound with the silent switch on, and music looping past its first loop on their iPhone.
- [ ] The original snakez folder is untouched.
