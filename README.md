# Snake Style

*Roll, whip, survive the swarm.*

Pick Jade or Blaze and hold a swamp full of bobbing lily pads against ever-bigger waves of leaping frogs: 5, then 100, then a thousand. Roll through them, whip them off the pads, chain hits for huge combos, and when the swarm finally wins, watch every frog you beat parade past.

**[▶ Play Snake Style](https://snakestyle.synapticnoise.com/)** in your browser. No install. It works on a computer with a keyboard (or a controller), and on a phone held sideways.

![The Snake Style title screen: Jade and Blaze either side of the logo in a misty swamp](media/screenshots/title.png)

## The swamp

| | |
|---|---|
| ![Wave 2: a hundred frogs pour into the swamp](media/screenshots/swarm.png) | ![Playing on a phone held sideways, with the stick and the Venom, Roll and Whip buttons](media/screenshots/phone.png) |
| **Wave 2.** Five frogs become a hundred. Then 150, 200… up to 2,000 at once. Poison dart frogs arrive at wave 4, boss frogs at wave 6. | **On a phone.** Hold it sideways: the swamp fills the screen, a stick appears wherever your left thumb lands, and the special move, Roll and Whip sit under your right. |
| ![The game over screen with the frog parade](media/screenshots/gameover.png) | ![Pause menu with PlayStation button prompts](media/screenshots/controller.png) |
| **The parade.** Every frog you beat hops across the game-over screen. Share a link to your result, and see your best. | **With a controller.** Plug in a PS5 controller (USB or Bluetooth) and press any button. Xbox and Switch controllers work too. |

## How to play

| Action | Keyboard | Controller | Phone |
|---|---|---|---|
| Move | ← → or A D | left stick or d-pad | stick (left thumb) |
| Jump (hold to hop) | ↑ or W | ✕ / A, or d-pad up | push the stick up |
| Drop through a pad | ↓ or S | d-pad down | pull the stick down |
| Roll | 0, Z or J | □ / X, or R1 | Roll button |
| Whip | 1, X or K | ○ / B, or R2 | Whip button |
| Special move | C or 2 | △ / Y | the Venom or Rattle button, left of Roll |
| Pause | P or Esc | Options / Menu | pause button |
| Mute | M or the speaker | Create / View | the speaker |

- Pick your snake on the title with ← → (or a tap), then Start or Enter.
- The game starts muted: press M or click the speaker for music and sound. Right-click (or long-press) the speaker, or open **Settings**, for volumes and vibration.
- On a controller, hold ✕ to hop and use R1 / R2 to attack at the same time. It works best in Chrome or Edge.
- On a phone you can add it to your home screen (Share → Add to Home Screen on iPhone, Install on Android) to play full screen, even offline.
- Found a bug? Pause and pick "Report a bug", press Ctrl+Shift+F, or hold Create on a controller for a second.

Every 40 frogs you beat drop a heart (+10 health), and from wave 2 one gold frog a wave drops a power-up for 12 seconds: **Long roll** (a fast roll that skims the water and crosses lily pads, bounces off the walls, and hops once if you jump mid-roll), **Shell** (blocks 3 hits), **Mega whip** (hits all around you) or, rarely, **Double jump** (jump again in mid-air). Clear every frog to bring the next, bigger wave. Hearts are the only way to get health back, and the swarm keeps growing, so sooner or later it gets you: then it's your score, the waves you cleared, a tally of every frog, and the parade. Your best score is saved.

Each snake has a **special move** that recharges slowly, so you fight normally while you wait for it. Jade's **venom spit** hits a cone in front of her for light damage, and for 4 seconds the frogs it touches move and bite slower and weaker; it's ready about every 16 seconds. Blaze's **rattle** makes nearby frogs flee and stop biting for 4 seconds, and knocks frogs off his own pad into the water; it's ready about every 10 seconds. A ring on the button fills while it recharges.

From wave 3, a **bonus timer** runs under the wave counter. Clear the wave before it runs out for a time bonus, points for every second left. Running out costs nothing.

### Scoring

- Small frog 10, medium 25, poison dart 35, boss 50.
- Each hit adds to your combo, and the combo multiplies the points. Keep hitting to keep it alive.

### Tips

1. **Combo mastery.** Keep attacking to keep the combo going.
2. **Roll for safety.** A roll makes you briefly untouchable: use it to escape when surrounded.
3. **Whip strategy.** The tongue whip keeps frogs at a distance.
4. **Platform advantage.** Fight on lily pads: the water slows you down.
5. **Water jumping.** Get right under a lily pad for a jump that lands precisely on it.
6. **Boss focus.** Take out the big frogs before they overwhelm you.

## How it was made

Snake Style was designed by Sera Galvin and Rich Conlan and built with Claude Code and ChatGPT pixel art, up to version 0.6.5. It played well on a computer, but phones couldn't really play it: the screen was too small. It was then finished by [Claude Code](https://claude.com/claude-code) with [gamegen](https://github.com/zeveck/gamegen), from these requests:

> `/gamegen --leeway little --plan-only --share-plan --mockups --finish`

> We'd like the finished version to work on phones too, ideally, but the screens were too small was the problem.

Then, after the plan was shared, keeping wave 2's jump to 100 frogs, keeping the Delete-key shortcut for test runs only, and adding music under the parade ("Yes, add music"). Two ideas were dropped from the plan at the designers' request: a wave banner, and a "Sound on?" nudge ("Starting muted just seems normal these days"). Then, to build it with a controller and a bug-report button:

> `/gamegen --continue https://github.com/zeveck/snake-style/tree/main/design --budget 30 --controller --feeback on`

gamegen surveyed the original, planned the finish with review agents, built it, and play-tested it at desktop and phone sizes with keyboard, touch and a pretend controller:

- **Kept exactly:** the art, the music, the wave counts, the parade, and the original's quirks (P to unpause, starting muted).
- **Phones:** a big landscape arena, a floating stick with Roll and Whip buttons that stay out of the action, and a "turn your phone" hint in portrait.
- **Sound:** every action got a sound effect, made with [audiogen](https://github.com/zeveck/audiogen) (ElevenLabs): the whip, the roll, the frog croaks, the splash, the wave horn, and the game over "wah-wah ba-dum-tss". The original music now loops seamlessly.
- **Controller:** PS5, Xbox and Switch controllers work, with their own button symbols.
- **Then, from the designers' GitHub issues:** the whip now cracks instead of slurping (#1); you healed between waves (#2; later taken out once hearts, power-ups and special moves were in); frogs drop hearts and a gold frog drops power-ups (#3); Jade looks more like a cobra when she swims and rolls, Blaze's whip pose has its eye back, and both snakes wiggle as they swim (#4); each snake got a special move, Jade's venom spit and Blaze's rattle (#5); and from wave 3 a bonus timer pays for every second left when you clear a wave (#6).
- **Under the hood:** a steady 60 updates a second on any screen, so a fast monitor no longer speeds the game up. Images are 90% smaller, so phones load it fast. The game installs as an app and plays offline. It also saves your best score.
- **Code-drawn extras:** the touch-button icons, the app icon and the turn-your-phone picture were made in code from the designers' own sprites.

The design, its reviews and the play-test screenshots are in [`design/`](design/). Earlier versions are in [CHANGELOG.md](CHANGELOG.md).

## Replaying the tests

`design/solutions/wave-1.json` is a recorded run that clears wave 1. The waves are random, so the proof is a bot that plays with real key presses rather than a fixed timeline. Serve the game, open it in a [playwright-cli](https://github.com/microsoft/playwright-cli) session, start a game, and run `playwright-cli -s=<session> run-code --filename=tools/bot-keys.js`. The scripts in `tools/` all drive the game with real input: `tools/bot-keys.js` (keyboard), `tools/bot-touch.js` (touch on a phone), `tools/check-pad.js` (the whole game by controller), plus checks for touch layout, audio, the music loop and the bug-report form.

## Playing locally

Snake Style is a plain web page with no build step. Serve the `game` folder with any static web server, for example:

    cd game
    python3 -m http.server 8000

then open http://localhost:8000. (`npm start` does the same on port 1990.) Browsers won't run it from a double-clicked file.

## Credits

- Game design: Sera Galvin & Rich Conlan
- Programming: Claude Code
- Pixel art: ChatGPT, with hand edits
- Music: "Slither and Slide" (Suno)
- Sound effects: made with audiogen (ElevenLabs)

## License

MIT License. Feel free to modify and share!
