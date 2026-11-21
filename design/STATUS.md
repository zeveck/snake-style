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
- Feedback: on (request 17). The repo is private, so the button and shortcut stay off until the game's repo is public (feedback.md); built in anyway.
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
- [ ] Art and audio
- [ ] Build
- [ ] Play-test
- [ ] Final review
- [ ] Polish pass
- [ ] Wrap up

## Plans page

Plans page: yes. Card "Planned" on https://synapticnoise.com/plans/: Plan -> https://github.com/zeveck/snake-style/tree/main/design (private: opens for the person, which they said is fine; consistent with the other cards), Design -> https://synapticnoise.com/plans/snake-style/. The plans page is meant to be reachable by link, not advertised. Plan files also copied to the gallery at plans/snake-style/ (the Design page and its linked files). Gallery commit 6317777. Update the card to "Built" / "Published" later.

## Design shared

https://claude.ai/artifact/6WvSHWnyusdMWQWUR3sM6J (slug 2cab3196-5508-4464-998e-e4c485137733, version 1795165170-d0fe), as a page. Published from a copy in the session scratchpad; `design/share/` holds the same page. Private to the person until they share it. Read its comments first on `--continue`.

## Where things stand

Plan only: stopped after the reviewed, shared design. Spent $0 of $20. Next: `/gamegen --continue` builds it.

Open questions for the person (also on the shared page):
- ~~Title music under the parade~~: decided, yes (request 4).
- The floating stick's circle can sit over the leftmost pad while the thumb is down (it fades when the snake is under it); fallback is an outline-only smaller stick.

Already made (in `.gamegen/candidates/`, $0): touch icons for Jade and Blaze, app icon, turn-phone picture. Playwright is installed in `.gamegen/tools/` (git-ignored) with capture scripts.

Notes for the build: `package.json` start script must serve `game/`; tidy the turn-phone arrow head.
