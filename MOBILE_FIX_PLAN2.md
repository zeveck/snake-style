# Snake Style - Mobile Fix Plan v2

**Version Tested:** v0.6.5
**Test Date:** 2025-11-29
**Test Methodology:** Playwright MCP automated testing at 412×915 pixels (and other viewports)
**Previous Assessments Reviewed:** MOBILE_ASSESSMENT.md, MOBILE_ASSESSMENT2.md, MOBILE_ASSESSMENT_CODEX.md, MOBILE_ASSESSMENT_GEMINI.md, MOBILE_FIX_PLAN.md

---

## Executive Summary

After thorough Playwright testing of v0.6.5, **NONE of the critical mobile issues identified in previous assessments (v0.5.9) have been fixed**. The game remains **UNPLAYABLE on mobile devices** due to:

1. **Mobile touch controls are INVISIBLE** (CSS cascade bug)
2. **Desktop keyboard hints show on mobile** (CSS specificity bug)
3. **Canvas is critically undersized** in both portrait and landscape
4. **WCAG accessibility violations** persist

**Current Mobile Readiness: 2/10**

---

## Test Results Summary

### Portrait Mode (412×915)

| Metric | Value | Status |
|--------|-------|--------|
| Canvas Size | 372×189px | Small (20.7% of viewport) |
| Desktop Controls | VISIBLE (display: flex) | **BUG** |
| Mobile Controls | INVISIBLE (display: none) | **BUG** |
| HUD Height | 81px | OK |
| Playable | NO - no touch controls | **CRITICAL** |

### Landscape Mode (667×375)

| Metric | Value | Status |
|--------|-------|--------|
| Canvas Size | 550×95px | **TINY** (25.3% of viewport) |
| Desktop Controls | VISIBLE (display: flex, 66px) | **BUG** |
| Mobile Controls | INVISIBLE (display: none) | **BUG** |
| HUD Height | 84px (22.4% of viewport) | Too large |
| Playable | NO - no touch controls, tiny canvas | **CRITICAL** |

### Large Landscape (915×412)

| Metric | Value | Status |
|--------|-------|--------|
| Canvas Size | 618×312px | Good (75.7% of viewport) |
| Desktop Controls | VISIBLE | Expected (>768px width) |
| Mobile Controls | INVISIBLE | Expected (>768px width) |
| Playable | NO - no touch controls | **CRITICAL** |

---

## Root Cause Analysis

### Bug #1: Mobile Controls Never Appear

**Location:** `style.css` lines 340-409

**Problem:** CSS cascade ordering issue

```css
/* Line 340-350: Media query tries to show mobile controls */
@media (max-width: 768px), (pointer: coarse) {
    #mobileControls {
        display: flex;  /* Intent: show on mobile */
    }
}

/* Line 390-396: Default rule comes AFTER and overrides */
#mobileControls {
    /* ... */
    display: none;  /* WINS because same specificity, later in file */
}

/* Line 407-409: Alternative activation via class */
#mobileControls.active {
    display: flex;  /* Requires JS to add .active class */
}
```

**Why It Fails:**
1. Media query sets `#mobileControls { display: flex }` at line 347-349
2. Default rule at line 396 `display: none` comes AFTER
3. Same specificity (both ID selectors = 1-0-0), so later rule wins
4. The `.active` class fallback requires JavaScript touch detection
5. Playwright/real browsers without touch events never get the class added

### Bug #2: Desktop Controls Always Visible

**Location:** `style.css` lines 344-346 vs 352-367

**Problem:** CSS specificity mismatch

```css
/* Line 344-346: Media query uses CLASS selector */
@media (max-width: 768px), (pointer: coarse) {
    .desktop-only {
        display: none;  /* Specificity: 0-1-0 (class) */
    }
}

/* Line 352-367: Default uses ID selector */
#desktopControls {
    display: flex;  /* Specificity: 1-0-0 (ID) - WINS */
}
```

**Why It Fails:**
- ID selector `#desktopControls` (1-0-0) beats class `.desktop-only` (0-1-0)
- The media query rule NEVER applies because it has lower specificity
- Desktop controls with "Arrow Keys | 0 | Roll | 1 | Whip" show on ALL devices

### Bug #3: WCAG Accessibility Violation

**Location:** `index.html` line 5

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
```

**Problem:** `user-scalable=no` prevents users from zooming, violating WCAG 2.1 Success Criterion 1.4.4 (Level AA).

### Bug #4: Missing Alt Text

**Location:** `index.html` lines 120, 171, 176

```html
<img id="player-portrait" class="player-portrait" src="" alt="">
<img id="gameOverBg" class="game-over-bg" alt="">
<img id="gameOverSnakePortrait" class="game-over-snake-portrait" src="" alt="">
```

**Problem:** Empty alt attributes provide no accessibility information.

### Bug #5: Audio Tooltip Text

**Location:** `index.html` line 225

```html
<span class="audio-tooltip">Right-click for audio options</span>
```

**Problem:** "Right-click" is desktop-only. Mobile users need "Long-press" instruction.

---

## Comparison with Previous Assessments

| Issue | v0.5.9 Status | v0.6.5 Status | Fixed? |
|-------|--------------|---------------|--------|
| Desktop controls on mobile | Broken | Broken | **NO** |
| Mobile controls invisible | N/A (different bug) | Broken | **NO** |
| user-scalable=no | Present | Present | **NO** |
| Missing alt text | Missing | Missing | **NO** |
| Landscape canvas tiny | 95px | 95px | **NO** |
| Portrait canvas small | 170px | 189px | Slightly better |

**Conclusion:** The previous MOBILE_FIX_PLAN.md was never implemented. All critical issues remain.

---

## Implementation Plan

### Phase 1: Critical CSS Fixes (15 minutes)

#### Fix 1.1: Hide Desktop Controls on Mobile

**File:** `style.css`
**Action:** Add ID-specific rule inside media query

**Find (around line 350):**
```css
@media (max-width: 768px), (pointer: coarse) {
    .mobile-only {
        display: block;
    }
    .desktop-only {
        display: none;
    }
    #mobileControls {
        display: flex;
    }
}
```

**Replace with:**
```css
@media (max-width: 768px), (pointer: coarse) {
    .mobile-only {
        display: block;
    }
    .desktop-only {
        display: none;
    }
    /* ID-specific override to beat #desktopControls specificity */
    #desktopControls {
        display: none !important;
    }
    #mobileControls {
        display: flex !important;
    }
}
```

**Why:**
- `!important` ensures these rules override any other declarations
- Targets the ID selector directly to match specificity

#### Fix 1.2: Fix Mobile Controls Default State

**File:** `style.css`
**Action:** Move default `display: none` BEFORE the media query OR remove dependency on `.active` class

**Option A - Reorder CSS (Recommended):**

Move the `#mobileControls` default block (lines 390-405) to BEFORE the media query block (line 340).

**Option B - Remove .active dependency:**

Delete lines 407-409:
```css
/* DELETE THIS - no longer needed with !important fix */
#mobileControls.active {
    display: flex;
}
```

### Phase 2: Accessibility Fixes (5 minutes)

#### Fix 2.1: Remove user-scalable Restriction

**File:** `index.html` line 5

**Change from:**
```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
```

**Change to:**
```html
<meta name="viewport" content="width=device-width, initial-scale=1.0">
```

#### Fix 2.2: Add Alt Text to Images

**File:** `index.html`

**Line 120:**
```html
<img id="player-portrait" class="player-portrait" src="" alt="Player character portrait">
```

**Line 171:**
```html
<img id="gameOverBg" class="game-over-bg" alt="Swamp background scenery">
```

**Line 176:**
```html
<img id="gameOverSnakePortrait" class="game-over-snake-portrait" src="" alt="Player snake character">
```

#### Fix 2.3: Fix Audio Tooltip for Mobile

**File:** `index.html` line 225

**Change from:**
```html
<span class="audio-tooltip">Right-click for audio options</span>
```

**Change to:**
```html
<span class="audio-tooltip desktop-only">Right-click for audio options</span>
<span class="audio-tooltip mobile-only">Long-press for audio options</span>
```

### Phase 3: Canvas Optimization (30 minutes)

#### Fix 3.1: Increase Portrait Canvas Size

**File:** `style.css` line 787

**Change from:**
```css
@media (max-width: 768px) {
    #gameCanvas {
        max-height: calc(100vh - 280px);
    }
}
```

**Change to:**
```css
@media (max-width: 768px) {
    #gameCanvas {
        max-height: calc(100vh - 220px);  /* Reduced from 280px */
    }

    .screen {
        padding: 10px;  /* Reduced from 20px - more width for canvas */
    }
}
```

**Expected Result:** Canvas gains ~60px height allowance and ~20px width.

#### Fix 3.2: Landscape Mode Strategy

**Recommendation:** Disable landscape mode with a friendly message (same as MOBILE_FIX_PLAN.md Phase 1 suggestion).

**Add to `style.css`:**
```css
/* Landscape orientation message */
.landscape-message {
    display: none;
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(26, 77, 46, 0.98);
    z-index: 10000;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    text-align: center;
    padding: 40px;
    color: white;
}

.landscape-message h2 {
    font-size: 1.8rem;
    margin-bottom: 15px;
    color: #4CAF50;
}

.landscape-message p {
    font-size: 1.1rem;
    opacity: 0.9;
}

.rotate-icon {
    font-size: 4rem;
    margin-bottom: 20px;
    animation: rotate-phone 2s ease-in-out infinite;
}

@keyframes rotate-phone {
    0%, 100% { transform: rotate(0deg); }
    50% { transform: rotate(-90deg); }
}

/* Show landscape message on mobile landscape */
@media (max-width: 900px) and (orientation: landscape) and (max-height: 500px) {
    .landscape-message {
        display: flex;
    }

    #gameScreen,
    #titleScreen {
        filter: blur(5px);
        pointer-events: none;
    }
}
```

**Add to `index.html` (before closing `</div>` of gameContainer):**
```html
<!-- Landscape Orientation Message -->
<div class="landscape-message">
    <div class="rotate-icon">📱</div>
    <h2>Please Rotate Your Device</h2>
    <p>Snake Style plays best in portrait mode</p>
</div>
```

---

## Testing Checklist

### After Phase 1:
- [ ] Portrait (412×915): Mobile controls visible (joystick + buttons)
- [ ] Portrait (412×915): Desktop controls hidden
- [ ] Landscape (667×375): Mobile controls visible OR landscape message shown
- [ ] Landscape (667×375): Desktop controls hidden
- [ ] Desktop (1920×1080): Desktop controls visible, mobile controls hidden

### After Phase 2:
- [ ] Pinch-to-zoom works on mobile
- [ ] Screen reader announces "Player character portrait" for HUD image
- [ ] Audio tooltip shows appropriate text per device type

### After Phase 3:
- [ ] Portrait canvas is larger (target: 200+ px height on small phones)
- [ ] Landscape shows friendly "rotate device" message
- [ ] No canvas overlap with any controls

---

## Implementation Priority

| Phase | Time | Impact | Effort |
|-------|------|--------|--------|
| Phase 1: CSS Fixes | 15 min | **CRITICAL** - Game becomes playable | Low |
| Phase 2: Accessibility | 5 min | High - WCAG compliance | Low |
| Phase 3: Canvas Optimization | 30 min | Medium - Better UX | Medium |

**Recommended Order:** Phase 1 → Phase 2 → Phase 3

---

## Risk Assessment

### Low Risk
- Removing `user-scalable=no` - Standard practice, no side effects
- Adding alt text - Purely additive change

### Medium Risk
- CSS `!important` rules - Could cause issues if more CSS is added later
- Mitigation: Add comments explaining why `!important` is necessary

### Higher Risk
- Canvas size changes - May affect game layout on some devices
- Mitigation: Test on multiple viewport sizes before deploying

---

## Success Metrics

| Metric | Current | Target |
|--------|---------|--------|
| Mobile controls visible | 0% of mobile viewports | 100% |
| Desktop controls hidden | 0% of mobile viewports | 100% |
| Canvas height (portrait) | 189px (20.7%) | 250px+ (27%+) |
| WCAG violations | 2 (zoom + alt text) | 0 |
| Mobile playability score | 2/10 | 7/10 |

---

## Appendix: Playwright Test Commands

To verify fixes, run these tests:

```bash
# Start server
npm start &

# Test portrait mode
# Viewport: 412x915
# Check: mobileControls.display === 'flex'
# Check: desktopControls.display === 'none'

# Test landscape mode
# Viewport: 667x375
# Check: landscape message visible OR mobile controls visible
# Check: desktopControls.display === 'none'
```

---

## Conclusion

The mobile issues have persisted from v0.5.9 through v0.6.5 without any fixes being implemented. The CSS bugs causing mobile controls to be invisible and desktop controls to be visible are straightforward to fix with the changes outlined in Phase 1.

**Immediate action required:** Implement Phase 1 CSS fixes to make the game playable on mobile devices.

---

**Plan Version:** 2.0
**Author:** Claude Code via Playwright MCP Testing
**Status:** READY FOR IMPLEMENTATION
