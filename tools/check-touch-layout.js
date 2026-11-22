// Taps Start (if on the title), then measures every touch control against the
// arena: each must lie below logical y = 500 or outside the arena's sides.
async page => {
  const cdp = await page.context().newCDPSession(page);
  const tap = async (sel) => {
    const b = await page.locator(sel).boundingBox();
    const p = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 9 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
    await page.waitForTimeout(100);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  if (await page.evaluate(() => __game.state().screen) === 'title') { await tap('#startBtn'); await page.waitForTimeout(1500); }
  return await page.evaluate(() => {
    const v = __game.view();
    const y500 = v.top + 500 * v.scale;
    const arena = { left: v.left, right: v.left + v.cssW };
    const ctrls = ['.special-btn', '.roll-btn', '.whip-btn', '#stickHint'].map(s => document.querySelector(s));
    const res = ctrls.map(el => {
      const b = el.getBoundingClientRect();
      const ok = b.top >= y500 || b.right <= arena.left || b.left >= arena.right;
      return { el: el.className || el.id, top: Math.round(b.top), left: Math.round(b.left), right: Math.round(b.right), bottom: Math.round(b.bottom), ok };
    });
    return { W: innerWidth, H: innerHeight, arena: { w: Math.round(v.cssW), h: Math.round(v.cssH), left: Math.round(v.left) }, y500: Math.round(y500), controls: res, screen: __game.state().screen };
  });
}
