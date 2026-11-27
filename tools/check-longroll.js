// Direct proofs for the reworked Long roll (issue #7). Needs ?test (no god mode).
// Usage: playwright-cli -s=<session> run-code --filename=tools/check-longroll.js
// Every roll and hop is a real key press (Z to roll, Up to hop).
async page => {
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const ticks = () => ev(() => __game.ticks());
  const waitTicks = async (n) => { const t0 = await ticks(); while ((await ticks()) - t0 < n) await page.waitForTimeout(10); };
  const tap = async (k, ms = 40) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };
  const fresh = async () => {
    await ev(() => { game.selectedSnakeId = 'green'; __game.goToWave(1); });
    await waitTicks(5);
    await ev(() => { game.enemies.length = 0; const id = __game.spawnFrog('large', 1150, 300); const f = game.enemies.find(e => e.id === id); f.jumpCooldown = 1e9; f.attackTimer = -1e9; f.x = 1150; f.y = -2000; f.vy = 0; window.__anchor = id; });
    await waitTicks(90);
  };
  const place = (where) => ev((w) => {
    const p = game.player, pads = [...game.lilyPads].sort((a, b) => a.x - b.x), pad = pads[1];
    if (w === 'pad') { p.x = pad.x + pad.width / 2 - p.width / 2; p.y = pad.y - p.height; p.onGround = true; }
    else if (w === 'water') { p.x = 260; p.y = 460; }
    else if (w === 'air') { p.x = 300; p.y = 300; p.vy = 2; p.onGround = false; }
    else if (w === 'wall') { p.x = 1000; p.y = 460; }
    p.vx = 0; p.facing = 1; p.rollCooldown = 0; __game.givePower('longroll');
  }, where);
  // Roll and watch: x travelled, lowest point (max y), whether it ever stalled while rolling
  const watch = async (opts = {}) => {
    const s0 = await ev(() => ({ x: game.player.x, y: game.player.y }));
    await tap('z');
    const tr = [];
    let hopped = false;
    for (let i = 0; i < 60; i++) {
      await waitTicks(1);
      const st = await ev(() => { const p = game.player; return { x: p.x, y: p.y, st: p.state, f: p.facing, vy: p.vy, inv: p.invulnerable }; });
      tr.push(st);
      if (opts.hopAt && !hopped && tr.filter(t => t.st === 'rolling').length >= opts.hopAt) { hopped = true; await tap('ArrowUp', 30); }
      if (tr.length > 3 && st.st !== 'rolling') break;
    }
    const rolling = tr.filter(t => t.st === 'rolling');
    let stalls = 0, path = 0;
    for (let i = 1; i < rolling.length; i++) { const d = Math.abs(rolling[i].x - rolling[i - 1].x); path += d; if (d < 2) stalls++; }
    return { start: [Math.round(s0.x), Math.round(s0.y)], end: [Math.round(tr.at(-1).x), Math.round(tr.at(-1).y)], path: Math.round(path),
      rollTicks: rolling.length, stalls, minY: Math.round(Math.min(...rolling.map(t => t.y))), maxY: Math.round(Math.max(...rolling.map(t => t.y))),
      flips: rolling.filter((t, i) => i && t.f !== rolling[i - 1].f).length };
  };
  const out = {};
  await fresh(); await place('pad'); await waitTicks(10); out.fromPad = await watch();
  await fresh(); await place('water'); await waitTicks(10); out.fromWater = await watch();
  await fresh(); await place('air'); out.fromAir = await watch();
  await fresh(); await place('water'); await waitTicks(10); out.hopFromWater = await watch({ hopAt: 8 });
  await fresh(); await place('wall'); await waitTicks(10); out.wallBounce = await watch();
  // Power ends mid-roll: the roll still finishes as a Long roll
  await fresh(); await place('water'); await waitTicks(10);
  await ev(() => { game.power.ticks = 5; });
  out.powerEndsMidRoll = await watch();
  // Frogs on pads above a water skim get hit; one hit per frog per pass
  await fresh(); await place('water'); await waitTicks(10);
  const ids = await ev(() => { const pads = [...game.lilyPads].sort((a, b) => a.x - b.x).filter(p => p.x > 320 && p.x < 600);
    return pads.map(pad => { const id = __game.spawnFrog('large', pad.x + pad.width / 2, pad.y - 20); const f = game.enemies.find(e => e.id === id); f.jumpCooldown = 1e9; f.attackTimer = -1e9; f.health = 1000; return id; }); });
  await waitTicks(20);
  const before = await ev((ids) => ids.map(id => __game.frog(id)), ids);
  await tap('z'); await waitTicks(50);
  const after = await ev((ids) => ids.map(id => __game.frog(id)), ids);
  out.padFrogs = before.map((b, i) => ({ onPad: b.onPad, dmg: b.health - after[i].health }));
  // Holding Roll and hopping every roll can't climb: the highest point stays a single hop above the water
  await fresh(); await place('water'); await waitTicks(10);
  await ev(() => { game.power.ticks = 100000; window.__top = 1e9; });
  await page.keyboard.down('z');
  for (let i = 0; i < 8 * 55; i++) {
    await waitTicks(1);
    const r = await ev(() => { const p = game.player; window.__top = Math.min(window.__top, p.y); return p.rollTimer; });
    if (r === 40 - 26) await tap('ArrowUp', 20);
  }
  await page.keyboard.up('z');
  out.heldHops = { highestY: Math.round(await ev(() => window.__top)) };
  // Normal roll unchanged (~99 px on a pad)
  await fresh(); await place('pad'); await ev(() => { game.power = null; }); await waitTicks(10); out.normalRoll = await watch();
  return out;
}
