// Plays the current wave by touch (CDP multi-touch): stick toward the nearest frog, tap Whip/Roll when close.
async page => {
  const cdp = await page.context().newCDPSession(page);
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const H = await page.evaluate(() => innerHeight);
  const whip = await page.locator('.whip-btn').boundingBox(), roll = await page.locator('.roll-btn').boundingBox();
  const limit = (await page.evaluate(() => window.__botLimit)) || 90;
  const target = await page.evaluate(() => window.__botTarget || (__game.state().wave + 1));
  const C = { x: 120, y: H - 140 };
  let S = { x: C.x, y: C.y, id: 1 };
  await T('touchStart', [S]);
  const t0 = Date.now(); let lastAtk = 0; const log = [];
  while (Date.now() - t0 < limit * 1000) {
    const s = await page.evaluate(() => {
      const st = __game.state(); const p = st.player; let near = null, nd = 1e9;
      for (const e of game.enemies) { const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 0.5; if (d < nd) { nd = d; near = { x: e.x, y: e.y }; } }
      return { st, near };
    });
    if (s.st.screen !== 'game' || s.st.dying) { log.push('ended: ' + s.st.screen); break; }
    if (s.st.wave >= target && s.st.frogsLeft > 0) { log.push('reached wave ' + s.st.wave); break; }
    const p = s.st.player;
    let dx = 0, dy = 0;
    if (s.near) { const d = s.near.x - p.x; dx = d > 30 ? 45 : d < -30 ? -45 : 0; }
    if (p.inWater && Math.random() < 0.5) dy = -50;
    S = { ...S, x: C.x + dx, y: C.y + dy };
    if (s.near && Math.abs(s.near.x - p.x) < 110 && Date.now() - lastAtk > 250) {
      lastAtk = Date.now();
      const b = Math.random() < 0.6 ? whip : roll;
      const A = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 };
      await T('touchStart', [S, A]); await page.waitForTimeout(60); await T('touchEnd', [A]);
    } else {
      await T('touchMove', [S]);
    }
    await page.waitForTimeout(50);
  }
  await T('touchEnd', [S]);
  return { secs: (Date.now() - t0) / 1000, log, state: await page.evaluate(() => __game.state()) };
}
