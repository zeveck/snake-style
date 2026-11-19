# Brief: finishing Snake Style

**In one sentence:** a snappy, cartoony swamp brawler where your snake rolls and whips through ever-larger swarms of leaping frogs, then watches every frog it beat parade past, now as good on a phone held sideways as it is with a keyboard.

**The feeling:** goofy, frantic, satisfying. Small hero, ridiculous odds, big numbers, and a victory-lap parade even when you lose.

## What they asked for

- [ ] Finish the game they started (`--finish`), changing it only a little (`--leeway little`): same mechanics, art and feel.
- [ ] "We'd like the finished version to work on phones too, ideally": playable on phones.
- [ ] "…but the screens were too small was the problem": the play area must be big on a phone, not a strip.
- [ ] Plan only for now (`--plan-only`), shared for comments with mock pictures (`--share-plan` read as `--share-design`, `--mockups` $5).
- [ ] Keep the wave 2 jump to 100 frogs and the swarm (confirmed).
- [ ] Keep the Delete-key instant death, but only with `?test` (agreed).

## What the original clearly aimed at (from its notes and history)

- Mobile play with a joystick and roll/whip buttons (built but hidden; four assessments and two fix plans).
- Sound effects (SFX slider exists; credits say "TBD").
- Sharing: social tags, share links, an SEO checklist of their own.

## Who and where

Rich Conlan and Sera Galvin (the designers), friends they share the link with. Desktop with a keyboard, and phones, held sideways. Sessions of 2–10 minutes: a run until the swarm wins.

## Style

Their own: bright chunky pixel art, dark outlines, lush green bayou, cartoon snakes and frogs; Suno "Slither and Slide" swampy music. Anything new (sound effects, touch button icons, app icon) matches it. No outside style references.

## Settings and decisions made for them

- Platform both; on phones, landscape is the main way to play (the arena is 2:1), with a "turn your phone" hint in portrait, which still works.
- Web target, no build step, kept in `game/`.
- Scope small: no new levels, enemies or characters.
- Budget $20; expected spend well under it (sound effects, a few small touch icons, mock pictures).
- Credit: Rich Conlan (GAMEGEN_CREDIT); the existing credits line "Game Design: Sera Galvin & Rich Conlan" stays.
