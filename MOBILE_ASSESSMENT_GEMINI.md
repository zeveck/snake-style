# Snake Style - Mobile Assessment Report (Gemini)

**Version Tested:** v0.5.9
**Test Date:** 2025-11-14
**Test Methodology:** Direct browser automation and inspection using Gemini's built-in tools across multiple mobile viewports.
**Devices Simulated:** iPhone SE (375x667), iPhone 12 Pro (390x844), and their landscape orientations.

---

## Executive Summary

This report provides a comprehensive mobile usability assessment of Snake Style v0.5.9. The evaluation, conducted using direct browser manipulation and inspection, confirms and expands upon the critical issues identified in previous reports. The game, in its current state, is **not suitable for a mobile audience**.

**Overall Mobile Readiness: 2/10** ⭐⭐

While the game is functional in portrait mode on some devices, the user experience is severely degraded by layout inefficiencies, persistent UI bugs, and critical failures in landscape mode. The landscape experience is completely broken, rendering the game unplayable.

### Key Findings:

*   **CRITICAL: Landscape Mode is Unplayable:**
    *   On smaller devices (iPhone SE), the canvas shrinks to a minuscule size (95px height) and is overlapped by the mobile controls.
    *   On larger devices (iPhone 12 Pro), the mobile controls disappear entirely in landscape mode, making the game impossible to play.
*   **CRITICAL: Persistent Desktop UI:** The desktop control hints (`Arrow Keys`, `0`, `1`) are visible on all tested mobile viewports, creating clutter and confusion.
*   **MAJOR: Inefficient Space Utilization:** In portrait mode, the game canvas occupies a small fraction of the available screen space, resulting in a suboptimal playing experience.
*   **MAJOR: Accessibility Violation:** The use of `user-scalable=no` in the viewport meta tag prevents users from zooming, a violation of WCAG 2.1.

### Recommendations:

The development team should prioritize fixing the critical issues before considering a mobile release. The following actions are recommended:

1.  **Immediately:** Remove `user-scalable=no` and fix the CSS to hide desktop controls on mobile.
2.  **Short-term:** Address the landscape layout issues, either by implementing a proper responsive layout or by forcing portrait orientation.
3.  **Medium-term:** Re-evaluate the mobile layout to make better use of screen real estate in all orientations.

---

## Detailed Findings: iPhone SE (375x667)

### Portrait Mode (375x667)

**Screenshot:**

![Title Screen - iPhone SE - Portrait](gemini_report/01-title-iphone-se-portrait.png)
![Gameplay - iPhone SE - Portrait](gemini_report/02-gameplay-iphone-se-portrait.png)

**Layout Analysis:**

| Element           | Dimensions (WxH) | Position (Top) | Notes                                         |
| ----------------- | ---------------- | -------------- | --------------------------------------------- |
| Viewport          | 375 x 667        | -              | -                                             |
| HUD               | 355 x 81         | 10             | Takes up significant vertical space.          |
| Canvas            | 335 x 170.5      | 248.25         | Small, with large gaps above and below.       |
| Mobile Controls   | 375 x 220        | 447            | Functional and well-sized.                    |
| Desktop Controls  | 301.86 x 66      | 581            | **Incorrectly visible.**                      |

**Issues:**

*   **Desktop Controls Visible:** The most glaring issue is the presence of desktop control hints, which should be hidden on a mobile device.
*   **Wasted Space:** There is a 157.25px gap between the HUD and the canvas, and a 29.25px gap between the canvas and the mobile controls. The canvas itself is only 170.5px high, meaning the wasted space is larger than the game area.

### Landscape Mode (667x375)

**Screenshot:**

![Gameplay - iPhone SE - Landscape](gemini_report/03-gameplay-iphone-se-landscape.png)

**Layout Analysis:**

| Element           | Dimensions (WxH) | Position (Top) | Notes                                         |
| ----------------- | ---------------- | -------------- | --------------------------------------------- |
| Viewport          | 667 x 375        | -              | -                                             |
| HUD               | 647 x 84         | 10             | -                                             |
| Canvas            | 550 x 95         | 140            | **Critically small and unplayable.**          |
| Mobile Controls   | 667 x 180        | 195            | **Overlaps the canvas by 40px.**              |
| Desktop Controls  | 333.5 x 66       | 289            | **Incorrectly visible.**                      |

**Issues:**

*   **Unplayable Canvas:** The canvas height of 95px is too small for any meaningful gameplay.
*   **Control Overlap:** The mobile controls overlap the bottom 40px of the canvas, further obscuring the game area.
---

## Root Cause Analysis

### 1. Desktop Controls Visibility

The desktop controls are visible on all mobile devices due to a CSS specificity issue. In `style.css`, the `#desktopControls` ID selector has a `display: flex` rule that overrides the `display: none` rule from the `.desktop-only` class in the media query.

```css
/* style.css:349-364 */
#desktopControls {
    position: absolute;
    bottom: 20px;
    ...
    display: flex; /* This overrides the media query */
}

/* style.css:340-347 */
@media (max-width: 768px), (pointer: coarse) {
    .desktop-only {
        display: none; /* This is being overridden */
    }
}
```

### 2. Landscape Layout Failures

The landscape mode fails for two main reasons:

*   **CSS Constraints:** The canvas's `max-height` is being overly constrained by the CSS, leading to a tiny game area on smaller devices.
*   **Inconsistent Mobile Control Rendering:** The mobile controls are not reliably rendered in landscape mode, as seen with the iPhone 12 Pro. This points to a flaw in the logic that determines when to show/hide the mobile controls.

### 3. Accessibility

The `user-scalable=no` in `index.html` is a direct violation of WCAG 2.1 and harms users with low vision.

---

## Recommendations

### P0 - Critical (Game Breaking)

1.  **Fix Desktop Controls on Mobile:**
    *   **Solution:** Increase the specificity of the media query rule or use `!important`.
    *   **Example:**
        ```css
        @media (max-width: 768px), (pointer: coarse) {
            #desktopControls {
                display: none !important;
            }
        }
        ```
2.  **Address Landscape Mode:**
    *   **Option A (Recommended): Force Portrait Mode.** This is the quickest way to ensure a consistent experience for mobile users.
    *   **Option B: Fix Landscape Mode.** This would involve a significant refactoring of the layout CSS and JavaScript to ensure the canvas is properly sized and the mobile controls are always present.
3.  **Remove `user-scalable=no`:**
    *   **Solution:** Remove `user-scalable=no` from the `<meta name="viewport">` tag in `index.html`.

### P1 - High Priority

4.  **Optimize Portrait Canvas Size:**
    *   **Solution:** Adjust the CSS to allow the canvas to fill more of the available vertical space. This will likely involve changing the `max-height` calculation for the canvas.

---
