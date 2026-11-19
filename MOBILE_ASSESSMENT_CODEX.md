# Snake Style – Mobile Assessment (Codex)

**Version Tested:** `v0.5.9`  
**Test Date:** 2025-11-14  
**Test Harness:** Playwright MCP against `npm start` (http://127.0.0.1:1990) emulating multiple mobile viewports, manual start of new game per run, screenshots saved in `/tmp/playwright-mcp-output/1763130364529`.

## Test Matrix (Canvas + Controls Measurements)

| Viewport | Canvas (px) | Canvas % of viewport height | Mobile controls height | Desktop controls visible? | Notes / Evidence |
| --- | --- | --- | --- | --- | --- |
| iPhone 12 Pro Portrait (390×844) | 350×178 | 21.1% | 220px (26%) | **Yes** – 66px bar at y=758 | Huge empty gap (113px) between canvas and controls, screenshot `playwright-mobile-390x844-gameplay.png` |
| iPhone SE Portrait (375×667) | 335×188 | 28.2% | 220px (33%) | **Yes** | Desktop overlay partially overlaps joystick, screenshot `playwright-mobile-375x667-gameplay2.png` |
| Landscape (667×375) | 550×95 | 25.3% | 180px (48%) | **Yes** | Controls overlap 40px of canvas; game view shrinks to a strip, screenshot `playwright-mobile-667x375-gameplay.png` |
| Small Landscape (568×320) | 440×40 | 12.5% | 180px (56%) | **Yes** | Canvas completely buried by controls (40px overlap), screenshot `playwright-mobile-568x320-gameplay.png` |
| Wide Landscape (844×390) | 580×290 | 74.4% | **Hidden (0px)** | **Yes** | Mobile controls disappear entirely, leaving no touch input, screenshot `playwright-mobile-844x390-gameplay.png` |

No console errors were recorded across sessions (`game.js:1560` logged “All assets loaded successfully!” each load).

## Key Findings

1. **Desktop-only HUD shows up on every mobile viewport (critical clutter).**  
   - `#desktopControls` has `display: flex;` with ID specificity (`style.css:354-373`), so the intended `.desktop-only { display: none; }` mobile override (`style.css:332-339`) never wins. The “Arrow Keys / 0 / 1” bar occupies 50–66px at the bottom of *every* phone layout and even overlaps the on-screen joystick in 375–568px viewports (see measurements above). This wastes scarce vertical space, contradicts the in-game instructions, and can intercept taps.

2. **Landscape layouts are unplayable.**  
   - At 667×375 the canvas shrinks to 95px tall (25% of viewport) and the controls consume 180px. There is a 40px overlap where the joystick/button tray sits over active gameplay (`playwright-mobile-667x375-gameplay.png`).  
   - At 568×320 the canvas is only 40px tall (12.5%) and entirely covered by the controls plus the desktop hint bar, making input guesswork. Both scenarios arise because `#mobileControls` is hard-coded to 180px height and anchored at the bottom (`style.css:380-409`) while the canvas height is bounded by `max-height: calc(100vh - 100px)` (`style.css:214-221`). No responsive logic reflows these pieces.

3. **Mobile controls vanish completely on devices wider than 768px.**  
   - The CSS only enables `#mobileControls` inside `@media (max-width: 768px)` (`style.css:402-409`). When simulating an 844×390 phone, the controls collapse to `0×0` and cannot be activated (`playwright-mobile-844x390-gameplay.png`).  
   - JavaScript reinforces this: `setupMobileControls()` only runs when `matchMedia('(max-width: 768px)')` or `(pointer: coarse)` matches at load time (`game.js:2035-2054`). Tablets or foldables opened in desktop-style width ship without touch handlers entirely.

4. **Portrait canvases use less than a third of the available vertical space.**  
   - iPhone 12 Pro portrait leaves 113px of empty swamp background between the canvas and controls; only 178px (21%) of the 844px viewport shows gameplay (`playwright-mobile-390x844-gameplay.png`).  
   - Root causes: the HUD is fixed at 81px tall, the canvas is locked to `max-height: calc(100vh - 100px)`, and the touch area is rigidly 220px (`style.css:214-409`). The design never reclaims the remaining ~370px, so sprites are tiny and combat readability suffers.

5. **Pause/input logic misclassifies many touch devices.**  
   - `game.isMobile` is derived from `(ontouchstart in window) && window.innerWidth < 768` inside `detectMobile()` (`game.js:1522-1534`). The result is never updated on resize, and the class `is-mobile` that gets toggled is unused in CSS.  
   - Any tablet >768px treats tap-to-unpause as “desktop only,” but still relies on touch controls for gameplay. Conversely, phones that boot in portrait (game.isMobile=true) and rotate to large landscape keep tap-to-unpause even though the designers intended P-key-only on desktop.

6. **Accessibility regressions remain unresolved.**  
   - Zooming is blocked via `<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">` (`index.html:4`) and reinforced by `body { touch-action: none; user-select: none; }` (`style.css:7-18`). This violates WCAG 1.4.4 (users cannot magnify UI).  
   - Critical imagery still lacks meaningful alt text (player HUD portrait `index.html:120`, game canvas, pause overlay) and the canvas has no ARIA role, so screen readers cannot interpret state changes.  
   - The audio tooltip literally says “Right-click for audio options” on mobile, even though the implementation requires a long-press (`audioToggle` markup `index.html:205-230`), leading to confusing guidance.

7. **Instructions + controls messaging conflict.**  
   - The “How to Play” panel on phones still dedicates half its copy to desktop keyboard directions (`index.html:73-90`), even though those keys are unusable on touch-only sessions.  
   - Simultaneously, the ever-present desktop control bar (Finding #1) contradicts the mobile instructions that sit immediately above the play area, leading to mixed cues during onboarding.

## Additional Observations

- Touch targets meet or exceed 70×70px for Roll/Whip and 100×100px for the joystick, so the tap zones themselves are comfortable (`style.css:412-455`).  
- Asset loading is robust; all 23 sprites loaded with no 404s or console errors on each test cycle.  
- Audio manager exposes separate sliders and supports long-press on the speaker icon for mobile context menus (`game.js:70-150`), though the UI text still references right-clicking.  
- Sharing from Game Over still copies URLs via `navigator.clipboard` (`game.js:1676`), but remember that many mobile browsers disallow clipboard writes on non-secure origins (worth validating before release).

## Recommendations

1. **Hide desktop HUD elements on small screens with specific selectors.** Add `@media (max-width: 768px) { #desktopControls { display: none !important; } }` or refactor to rely on the `.desktop-only` class instead of ID-level display rules (`style.css:332-374`).
2. **Rebuild the layout grid for mobile.** Make the canvas the dominant element: allow it to grow up to ~70% height in portrait, shrink the HUD, and convert the touch controls to overlay buttons that float over unused corners. In landscape, move controls to the sides and remove fixed 180/220px heights.
3. **Drop the 768px gate for `#mobileControls`.** Use pointer detection exclusively and keep controls visible whenever `game.isMobile` or coarse pointers are detected. Also attach/detach touch listeners on `matchMedia('(pointer: coarse)')` change events so rotation works reliably.
4. **Remove `user-scalable=no` and loosen `touch-action`.** Allow at least 2× zoom and reinstate pinch-to-zoom so low-vision players can enlarge UI. Restore text selection on non-critical elements (instructions, buttons) to improve accessibility.
5. **Refresh onboarding copy for mobile players.** Default the instructions panel to the touch section, mention the tap targets explicitly, and update the audio tooltip to say “Tap or long-press.” Consider hiding keyboard-specific instructions entirely once a touch input is detected.
6. **Wire `detectMobile()` to resize events and use its result.** Update `game.isMobile` whenever the viewport crosses breakpoints so pause overlays, tooltips, and future responsive behaviors stay accurate.
7. **Instrument usability fixes with real devices.** After layout adjustments, re-run Playwright plus spot-check on physical phones/tablets to ensure the canvas fills available space, controls avoid overlap, and all breakpoints behave consistently.

With the above addressed, Snake Style can reclaim most of the wasted screen real estate, eliminate conflicting instructions, and deliver a mobile experience that matches the polish of its art and combat loop.
