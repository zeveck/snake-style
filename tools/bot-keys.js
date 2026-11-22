// Plays the current wave with real key presses until it's cleared (or time runs out).
// Usage: playwright-cli -s=<session> run-code --filename=tools/bot-keys.js
// Reads window.__botLimit (seconds, default 90) and window.__botTarget (wave to reach).
// window.__botSpecial = true also fires the snake's special (C) when it's ready and a
// frog is close; left unset, the bot plays exactly as before.
async page => {
  const limit = (await page.evaluate(() => window.__botLimit)) || 90;
  const useSpecial = !!(await page.evaluate(() => window.__botSpecial));
  const target = await page.evaluate(() => window.__botTarget || (__game.state().wave + 1));
  const k = page.keyboard;
  const held = new Set();
  const hold = async (key, on) => {
    if (on && !held.has(key)) { held.add(key); await k.down(key); }
    if (!on && held.has(key)) { held.delete(key); await k.up(key); }
  };
  const t0 = Date.now();
  let lastAttack = 0;
  const log = [];
  while (Date.now() - t0 < limit * 1000) {
    const s = await page.evaluate(() => {
      const st = __game.state();
      const p = st.player;
      let near = null, nd = 1e9;
      for (const e of game.enemies) {
        const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 0.5;
        if (d < nd) { nd = d; near = { x: e.x, y: e.y }; }
      }
      return { st, near, nd, ready: !!(game.special && game.special.cd === 0) };
    });
    if (s.st.screen !== 'game' || s.st.dying) { log.push('ended: ' + s.st.screen); break; }
    if (s.st.wave >= target && s.st.frogsLeft > 0) { log.push('reached wave ' + s.st.wave); break; }
    const p = s.st.player;
    if (s.near) {
      const dx = s.near.x - p.x;
      await hold('ArrowRight', dx > 30);
      await hold('ArrowLeft', dx < -30);
      // Hop up out of the water onto pads; whip when close.
      await hold('ArrowUp', p.inWater && Math.random() < 0.5);
      if (useSpecial && s.ready && s.nd < 160 && p.state === 'idle') {
        await k.press('c');
        log.push('special at wave ' + s.st.wave);
      } else if (Math.abs(dx) < 110 && Date.now() - lastAttack > 250) {
        lastAttack = Date.now();
        await k.press(Math.random() < 0.6 ? 'x' : 'z');
      }
    } else {
      for (const key of [...held]) await hold(key, false);
    }
    await page.waitForTimeout(50);
  }
  for (const key of [...held]) await hold(key, false);
  return { secs: (Date.now() - t0) / 1000, log, state: await page.evaluate(() => __game.state()) };
}
