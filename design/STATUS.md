# Snake Style

## Requests

1. `/gamegen --leeway little --plan-only --share-plan --mockups --finish`
2. "We'd like the finished version to work on phones too, ideally, but the screens were too small was the problem."
3. "go" (approving the finish plan, including keeping the wave-2 jump to 100 frogs and limiting the Delete key to `?test`)
4. "Yes, add music" (answering: title music softly under the game-over parade)
5. `/gamegen --plans` (run from snakez, whose .env has GAMEGEN_PLANS=synapticnoise.com/plans)
6. "But synapticnoise.com is served publicly for the domain. It can serve the assets fine. Just not as links to github?"
7. "yes" (approving the plans page card)
8. "\"Turn your phone sideways to play\" looks awkward because \"play\" wraps."
9. "* A wave banner, \"WAVE 2 · 100 FROGS!\", during the breather between waves, so the jump to 100 lands as the gag it is. no, don't add this banner"
10. "\"A \"Sound on?\" nudge on the title screen. The game still starts muted, but now you can tell it has sound.\" seems weird? Starting muted just seems normal these days"
11. "What are you saying you'd fix?"
12. "make a private repo for it and fix the link?"
13. "\User should be able to publish a game but leave the repo private? Is there a way to do that now?"
14. "The link opening only for me for private repos is fine."
15. "This page isn't meant to be public public, just accessible."
16. "The key was being consistent."
17. `/gamegen --continue https://github.com/zeveck/snake-style/tree/main/design --budget 30 --controller --feeback on` (run in a dev container at /workspaces/gg-test4; `--controller` read as `--gamepad`, `--feeback on` as `--feedback on`)
18. `/gamegen --publish --no-confirm`
19. `/gamegen --fix #1 #2`
    - #1: Whip sound effect (https://github.com/zeveck/snake-style/issues/1)
    - #2: Healing (https://github.com/zeveck/snake-style/issues/2)
20. `/gamegen --art-sheet --publish`
21. "Yes"
22. `/gamegen --fix #3 package 2: hearts every 40 kills (heal 10), one gold frog per wave from wave 2 dropping Long roll, Shell, Mega whip or (rarer) Double jump, 12 seconds each`
    - #3: Drop items and power-ups (https://github.com/zeveck/snake-style/issues/3)
23. `/gamegen --fix #4 Jade swimming and rolling should read as a cobra (hood and yellow belly, like her whip pose); Blaze's whipping pose is missing his eye`
    - #4: Graphic polish (https://github.com/zeveck/snake-style/issues/4)
    - Earlier, in chat: "Jade swimming doesn't quite read cobra and jade rolling a little not. blaze whipping is missing eyes."
24. `/gamegen --publish`
25. "yes"
26. `/gamegen --change make Jade's belly in her jumping and idle poses the same gold-yellow as her other poses without changing the pose too much as the graphics look good otherwise --publish --no-confirm`
27. "Changes to art should have updated the art page? But we should probably make it consistent everywhere."
28. `/gamegen --publish`
29. `/gamegen --change give each snake a rare special move on a new button (C/2, △/Y, a third touch button) with its cooldown shown as a filling ring: Jade spits venom in a cone ahead (10 damage; frogs move and bite at half speed for 4 s, shown by a pulsing purple tint and drips; 12 s cooldown); Blaze rattles his tail (frogs nearby flee and can't bite for 2 s, frogs on his lily pad are knocked into the water; 10 s cooldown); keep poison frogs' colours as they are`
    - "We should file an issue to track it" → #5: Special moves: Jade's venom spit and Blaze's rattle (https://github.com/zeveck/snake-style/issues/5)
30. "This should probably be a separate issue after, but another thought is that we could have a bonus timer per wave. You don't lose if it runs out, you just get a decent bonus for anything remaining on it if you finish the wave with it non-zero? It should be hard but not impossible to finish with a good bit still on the bonus timer? Doable or too fiddly?" → filed #6 (https://github.com/zeveck/snake-style/issues/6), to build after #5; #5's balance runs log per-wave clear times for tuning it.
31. "No, the bonus timers should probably start with Wave 3?" → #6 decided: no timer on waves 1–2; timers from wave 3 on.
32. "The bonus should be for how much time left, but you should probably be given more time as the wave gets harder." → #6 decided: bonus = points per second left (no extra wave multiplier); each wave's time limit grows with its difficulty, set per wave from measured clear times so every wave is about equally tight.
33. "Sounds good. When all that is in have an agent do a sweep pass to make sure everything is looking good/complete." → plan: finish #5, build #6, then a fresh sweep agent (whole game, all sizes, keys/touch/pad), fix what it finds, report; publish only when asked.
34. `/gamegen --publish`
35. "The venom doesn't look very good. It looks too much like a shower of digital squares and not enough like venom, and what happens is unclear."
36. "There should be some kind of indication of the health refill and the round bonus happening."
37. `/gamegen --publish`
38. "The new venom is better but not great, but it still happens too fast to really see/appreciate. Let's try again and run the server locally so I can iterate it some."
39. "Let's try more smaller bubbles and get get rid of the squiggly bits."
40. "I don't think we need the glowing cone."
41. "the only thing that's weird is it all comes out of where i was at the moment i hit the button even if i'm in motion. too hard to track with my mouth?"
42. "The rattle effect is confusing. Why do the frogs get little white bars?"
43. "Let's try the tremble and !. The effect doesn't last long enough to be interesting. venom is clearly waaaaaay better"
44. "By the effect doesn't last long enough, I meant, the effect on the frogs. fleeing for 2 seconds barely matters"
45. "Better, but maybe they should hop away at higher speed or something. How long is the window they retreat for now?"
46. "Okay. This is good. Blaze's graphics/size don't feel as consistent as Jade's -- in particular, the whip feels like the size/color goes off. We like our graphics, but need to adjust so it feels better. Let's fix that and publish."
    - (publish, as asked in request 46)
47. "A kinda fiffly complain that may be easy to fix. The new Blaze art is more consistent, but the whip image doesn't have the same outlining the others do. They seem more like black lines while the Blaze whip image the outlines are maybe orangey? Do you see what I'm saying?"
48. "We should also take out the between round auto-healing. I think it's not necessary now. Make sure to clean it up properly and not just comment it out."
49. "The outline is better, but now it's really hard to tell there is a rattle on the end of Blaze's tail during a whip."
50. "During the whip Blaze loses the segment lines on her yellow tummy section? She still feels like she's maybe slightly shrinking some relative to the rest pose?"
51. `/gamegen --publish --no-confirm`
52. `/gamegen --bugcheck`
53. "If you find any bugs, do a /gamegen:gamegen --fix all --publish --no-confirm after."
54. `/gamegen --fix all --publish --no-confirm`
    - #7: Long roll (https://github.com/zeveck/snake-style/issues/7)

## Settings

- From: `D:\LocalDev\ClaudeCode\snakez`, finish a copy, leeway little
- Copy: `D:\LocalDev\ClaudeCode\snakez-finished` (own repo; git remote `original` points at the old folder, never pushed to)
- GitHub: https://github.com/zeveck/snake-style, **private** (made before publishing so it stays private; `/gamegen --publish` keeps it private and serves the game publicly from it)
- Read as: `--finish` with no folder = snakez (the folder it was run in); `--share-plan` = `--share-design page`; `--mockups` with no amount = $5
- Platform: both (desktop + phones; phones landscape-first)
- Target: web (plain HTML/JS, no build step)
- Scope: small (finishing an existing arena game; no new levels)
- Budget: $30 (from request 17; was $20 for the plan); mock pictures were $5 of it ($0 spent)
- Gamepad: yes (request 17)
- Feedback: on (request 17). The repo is public, and the button and shortcut are on, since 2026-12-27.
- Build machine (request 17): dev container, clone at /workspaces/gg-test4/snake-style; `.env` is in the parent folder /workspaces/gg-test4, so generators run from there. playwright-cli ok, Pillow ok. The plan-time `.gamegen/candidates/` didn't come with the clone; the icons are in `design/share/img/` (app icon only 256 px there: remake at 1024 in code).
- Rounds: 2
- From .env: publish domain synapticnoise.com, gallery zeveck/synapticnoise, making-of on, DNS godaddy; plans page synapticnoise.com/plans (set in snakez/.env; add GAMEGEN_PLANS to this folder's .env too)
- Plan only: yes (stop after the reviewed, shared design)
- 3D: no
- Credit: Rich Conlan (from GAMEGEN_CREDIT). The game's own credits also name Sera Galvin & Rich Conlan as designers; keep that.
- ElevenLabs tier: creator (paid: no credit line needed)
- Available: imagegen2 + anim8gen (OpenAI ok), nanogen (Gemini ok), audiogen (ElevenLabs ok), node, python3 + Pillow (via a Git Bash `python3` stand-in at `~/.local/bin/python3`), Playwright via npx (no playwright-cli)
- Keys: `.env` in this folder (copied from snakez, git-ignored). Run generators from this folder.

## Phases

- [x] Preflight: setup check passes
- [x] Survey of the original (design/ORIGINAL.md)
- [x] Copy made, game moved into game/ (commits b706050, de78bf7)
- [x] Brief
- [x] Design
- [x] Design review (2 rounds; 27 + 21 findings, all folded in; see REVIEW_LOG.md)
- [x] Shared design with mock pictures (mock-ups composed in code from real captures, $0)
- --- stops here (plan only); `/gamegen --continue` builds ---
- [x] Continue (request 17): shared design had no comments; setup check passes
- [x] Controller + Report a bug added to the design, one review round (9 findings, all applied; REVIEW_LOG round 3)
- [x] Art and audio: 13 sound effects ($2.04), music loop points + 128 kbps, icons in code, images shrunk
- [x] Build: milestones 1–5 (commits f35899c … a6ace65), each played
- [x] Play-test: 48 screenshots at 4 sizes, scanner clean, 0 flashes, wave-1 replayed twice, whole run to game over by keys and by touch, offline on stamped build; 12 look fixes in progress
- [x] Final review: bug hunter (3 fixed, c2ca170), play-test look fixes (12, ca6b2bc), playtester ("fun and frantic, ready to ship"; 3 to fix; health refill left as a suggestion: balance is the person's)
- [x] Polish pass: 12 polish + 3 playtester findings fixed (2078f5f): player marker in swarms, default snake highlight + choose hint, sound hint for returning pad players, one dialog style, shared-result heading, parade 1x/2x/3x, Android rotation text, compact game-over chips; every screen re-shot, scanner clean, wave-1 bot + pad run pass
- [x] Published (request 18): https://snakestyle.synapticnoise.com/ from the private repo zeveck/snake-style (Pages workflow, GoDaddy CNAME added, HTTPS on), live-checked on desktop and phone; added to the top of synapticnoise.com (gallery 043e1a9); plans card "Published" with Play link. Report a bug: no button (private repo). GitHub preview image: not asked (private repo). Title-screen GitHub link left out: the repo is private.
- [x] Wrap up: README (their content + making-of), social card, GitHub preview (media/github-social.jpg: upload by hand), Pages workflow, media/screenshots

## Plans page

Plans page: yes. Card "Built" (was "Planned") on https://synapticnoise.com/plans/: Plan -> https://github.com/zeveck/snake-style/tree/main/design (private: opens for the person, which they said is fine; consistent with the other cards), Design -> https://synapticnoise.com/plans/snake-style/. The plans page is meant to be reachable by link, not advertised. Plan files also copied to the gallery at plans/snake-style/ (the Design page and its linked files). Gallery commit 6317777. Update the card to "Built" / "Published" later.

## Design shared

https://claude.ai/artifact/6WvSHWnyusdMWQWUR3sM6J (slug 2cab3196-5508-4464-998e-e4c485137733, version 1795165170-d0fe), as a page. Published from a copy in the session scratchpad; `design/share/` holds the same page. Private to the person until they share it. Read its comments first on `--continue`.

## Where things stand

Issue #7 (request 54): Long roll reworked: starts at 15 px/tick and eases to a steady 9 (~375 px, the same from a pad, the water or mid-air), holds its line over gaps and through pads, one hop on a fresh jump press (only from a pad or the water), bounces off walls, one hit per frog per pass, reaches frogs on pads while skimming, gold ghost trail and spray, "JUMP TO HOP!" on the first 2 pickups, a How-to-play tip. Design review (player + builder, 14 findings, all applied); a fresh code review found a stair-step climb off the top of the screen (fixed). Proof: tools/check-longroll.js (pad/water/air/hop/wall/power ends mid-roll/pad frogs/held hops can't climb/normal roll unchanged), controller hop as Blaze, holding Roll 5 s in a wave-3 crowd still loses health, wave-1 key bot (seed 3, wave 2 in 5.4 s), check-special and check-pad pass, no console errors; shots at 1280x720 and 852x393 in design/screenshots/issue7/. No art or sound spent ($0). Published (commit e003349; deploy run 45933046856, after the push's run and its re-run hit GitHub's "artifact not found" hiccup): live at https://snakestyle.synapticnoise.com/, checked at 1280x720 and iPhone 15 852x393, new code and tip served, game starts, no console errors. Gallery, art page and plans card unchanged (no art, title or card changes). Issue #7 closes from the pushed "Fixes #7" commit.


Bug check (request 52) and fixes published (request 53): five fixes live at https://snakestyle.synapticnoise.com/ (commits 158f84e…cee7b4b; deploy run 45445961996, after the push's run hit GitHub's "artifact not found" hiccup again). Checked live at 1280x720 and iPhone 15 852x393: game starts, no console errors, new code served. Gallery and art page unchanged (no art, title or card changes). Spent $5.14 of $30 (the bug check cost nothing). design/bugcheck/ (205 MB of reviewer shots) is git-ignored, kept locally.

## Bug check (2026-11-24)

Three fresh reviewers (playtester, bug hunter, polish) at 1280x720, 800x600, iPhone 15 landscape 852x393 and portrait; keys, touch, fake PS/Xbox pad; waves 1–4 by play, to 10 by test hooks. No crashes, soft-locks, console errors, lost saves or offline problems. Screenshots in design/bugcheck/. Fixing all, then publishing (request 53). Proof: each fix seen at 852x393 (and the bonus at 1280x720 and 800x600), wave-1 key bot (seed 3, wave 2 in 6.7 s), check-special and check-pad pass, no console errors; shots in design/bugcheck/fixes/.

1. Phones: the TIME BONUS tally is drawn under the wave box (canvas y 118 fixed). Small. — fixed (158f84e)
2. Phones: an active power-up leaves an empty ~110 px band in the HUD panel (152 px chip with its name hidden). Small. — fixed (d12e4db)
3. Phones: the stick hint ring stays all of wave 1, overlapping the real stick (and floating over the arena upright). Small. — fixed (cee7b4b)
4. Blaze's whip in the water is drawn at 80 instead of 120, so he shrinks (inWater checked before whipping). Small. — fixed (bd741d6)
5. Phones: "New best!" runs outside the Best box on game over. — not a bug: only during its 1.8 s pop-in animation (scale 1.3), then it sits inside the box (measured at 852x393 on two runs)
6. After a roll the snake keeps a 40x40 hitbox until his next whip (roll end never restores 50x40). Small. — fixed (8d94734)

Also noticed (below the bar): power-up icons show Jade for Blaze too; Enter on game over can press a mouse-focused button, or start a run with Settings open (few); Jade's venom slick covers her head when she spits while swimming; wave frogs spawn in one row (the original's "rain", kept on purpose); the turn-your-phone picture always shows Jade; title music restarts on unmute; the wave-3 time bonus (+240k for 24 s) is large next to the score.

- Change (2026-12-27): "Report a bug" files reports itself through the shared report server, with the screenshot, Speak and the controller in the form; gamegen's current report.js and gh-feedback 2026.12.27. The controller followed is the one in use, not the first listed. The repo is public now, so the button, shortcut and How to Play lines show. Holding Create for a second reports a bug; a tap still turns sound on or off, now as it's let go. A report from the title has no picture (it was a blank one). Checked with feedback-check.cjs and by hand with a pretend controller.
