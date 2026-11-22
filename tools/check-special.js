// Direct proofs for the special moves (issue #5). Needs ?test (no god mode).
// Usage: playwright-cli -s=<session> run-code --filename=tools/check-special.js
// Setup (clearing the wave's frogs, placing the snake) goes through the page;
// every special is fired with a real key press (C).
async page => {
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const ticks = () => ev(() => __game.ticks());
  const waitTicks = async (n) => { const t0 = await ticks(); while ((await ticks()) - t0 < n) await page.waitForTimeout(20); };
  const pressC = async () => { await page.keyboard.down('c'); await page.waitForTimeout(60); await page.keyboard.up('c'); };
  // A fresh run as `snake`, wave 1's frogs removed, one far-away frog kept so the wave never ends.
  const fresh = async (snake) => {
    await ev((s) => { game.selectedSnakeId = s; __game.goToWave(1); }, snake);
    await waitTicks(5);
    await ev(() => { game.enemies.length = 0; const id = __game.spawnFrog('large', 1150, 480); const f = game.enemies.find(e => e.id === id); f.jumpCooldown = 1e9; f.attackTimer = -1e9; window.__anchor = id; });
    await waitTicks(90);   // the snake lands on its pad
  };
  const out = {};

  // 1. Venom cone: behind, outside 35 deg, outside 250 are untouched; inside are envenomed with 10 less health.
  await fresh('green');
  const cone = await ev(() => {
    const p = game.player; p.facing = 1;
    const cx = p.x + p.width / 2, cy = p.y + p.height / 2;
    const mk = (name, dx, dy) => { const id = __game.spawnFrog('small', cx + dx, cy + dy); const f = game.enemies.find(e => e.id === id); f.jumpCooldown = 1e9; f.attackTimer = -1e9; return [name, id]; };
    __game.readySpecial();
    return Object.fromEntries([mk('inside150', 150, -20), mk('inside240', 240, -10), mk('behind', -120, -20), mk('angle42', 120, -110), mk('range270', 270, -10)]);
  });
  await pressC();
  await waitTicks(4);
  out.cone = await ev((ids) => Object.fromEntries(Object.entries(ids).map(([k, id]) => { const f = __game.frog(id); return [k, f && { envenomed: f.envenomed > 0, health: f.health }]; })), cone);
  out.coneSpecial = await ev(() => __game.state().special);

  // 2. An envenomed small frog in the water can't reach a pad (and a normal one can).
  const reach = async (venom) => {
    await fresh('green');
    const id = await ev((venom) => {
      const p = game.player;
      const pad = game.lilyPads[0];
      const id = __game.spawnFrog('small', pad.x + pad.width / 2 + 10, 485);
      const f = game.enemies.find(e => e.id === id);
      if (venom) f.envenomed = 100000;      // stays envenomed for the whole watch
      f.attackTimer = -1e9;
      f.jumpCooldown = 10;
      window.__watch = { id, minBottom: 1e9, padTicks: 0 };
      return id;
    }, venom);
    for (let i = 0; i < 40; i++) {
      await ev(() => { const f = game.enemies.find(e => e.id === __watch.id); if (!f) return; __watch.minBottom = Math.min(__watch.minBottom, f.y + f.height); if (f.onPad) __watch.padTicks++; });
      await page.waitForTimeout(100);
    }
    return ev(() => ({ peakAboveWater: Math.round(500 - __watch.minBottom), samplesOnPad: __watch.padTicks }));
  };
  out.waterVenom = await reach(true);
  out.waterNormal = await reach(false);

  // 3. An envenomed frog's bite does half damage (rounded up): medium 6 -> 3.
  await fresh('green');
  out.bite = await ev(async () => {
    const p = game.player;
    const id = __game.spawnFrog('medium', p.x + p.width / 2, p.y + p.height / 2);
    const f = game.enemies.find(e => e.id === id);
    f.jumpCooldown = 1e9; f.envenomed = 1000; f.attackTimer = 85;
    p.invulnerable = 0;
    const h0 = p.health;
    await new Promise(r => setTimeout(r, 600));
    return { before: h0, after: p.health, lost: h0 - p.health, normalDamage: f.config.attackDamage };
  });

  // 4. A fleeing frog within 35 px for 120 ticks never bites (snake in the water, frog on it).
  await fresh('orange');
  await ev(() => { const p = game.player; p.x = 600; p.y = 460; p.vx = 0; });
  await waitTicks(30);
  const fl = await ev(() => {
    const p = game.player;
    const id = __game.spawnFrog('small', p.x + p.width / 2, p.y + p.height / 2);
    const f = game.enemies.find(e => e.id === id);
    f.jumpCooldown = 1e9; f.attackTimer = 85;
    f.jumpTowards = () => { };              // pinned in place: no forced jump away
    __game.readySpecial();
    window.__fl = { id, h0: p.health, maxDist: 0, bites: 0 };
    return id;
  });
  await pressC();
  const t0 = await ticks();
  let flSamples = 0;
  while ((await ticks()) - t0 < 118) {
    await ev(() => { const f = game.enemies.find(e => e.id === __fl.id); const p = game.player; if (!f) return; __fl.maxDist = Math.max(__fl.maxDist, Math.hypot(p.x - f.x, p.y - f.y)); __fl.fleeing = f.fleeing; __fl.timer = f.attackTimer; __fl.h = p.health; });
    flSamples++;
    await page.waitForTimeout(30);
  }
  out.flee = await ev(() => ({ healthBefore: __fl.h0, healthAfter120: __fl.h, maxDistPx: Math.round(__fl.maxDist), attackTimerHeldAt: __fl.timer, fleeingLeft: __fl.fleeing }));
  await waitTicks(30);
  out.flee.healthAfterFleeEnds = await ev(() => game.player.health);
  out.flee.samples = flSamples;

  // 5. Rattle knock-off: a frog on Blaze's pad ends in the water; one on another pad doesn't.
  await fresh('orange');
  const ko = await ev(() => {
    const p = game.player;
    const mine = game.lilyPads.find(pad => { const cx = p.x + p.width / 2; return cx >= pad.x && cx <= pad.x + pad.width; });
    const other = game.lilyPads[game.lilyPads.indexOf(mine) + 1];
    const mk = (pad, off) => { const id = __game.spawnFrog('small', pad.x + pad.width / 2 + off, pad.y - 40); const f = game.enemies.find(e => e.id === id); f.jumpCooldown = 1e9; f.attackTimer = -1e9; return id; };
    p.facing = 1;
    return { same: mk(mine, 18), other: mk(other, 0), dist: Math.round(other.x + other.width / 2 - (p.x + p.width / 2)) };
  });
  await waitTicks(40);
  out.knockBefore = await ev((ko) => ({ same: __game.frog(ko.same), other: __game.frog(ko.other) }), ko);
  await ev(() => __game.readySpecial());
  await pressC();
  const watch = { sameWater: false, otherWater: false, otherOnPadAtEnd: null };
  const k0 = await ticks();
  while ((await ticks()) - k0 < 120) {
    const r = await ev((ko) => ({ same: __game.frog(ko.same), other: __game.frog(ko.other) }), ko);
    if (r.same && r.same.inWater) watch.sameWater = true;
    if (r.other && r.other.inWater) watch.otherWater = true;
    watch.otherOnPadAtEnd = r.other && r.other.onPad;
    watch.sameFleeing = watch.sameFleeing || (r.same && r.same.fleeing > 0);
    watch.otherFleeing = watch.otherFleeing || (r.other && r.other.fleeing > 0);
    await page.waitForTimeout(40);
  }
  out.knock = { ...watch, otherPadDist: ko.dist };

  // 6. Cooldowns: 60 a second, frozen in pause and hit pause, reset on Play Again.
  await fresh('green');
  await ev(() => __game.readySpecial());
  await pressC();
  await waitTicks(2);
  const a = await ev(() => ({ cd: __game.state().special.ticksLeft, t: performance.now() }));
  await page.waitForTimeout(1000);
  const b = await ev(() => ({ cd: __game.state().special.ticksLeft, t: performance.now() }));
  out.cdPerSecond = Math.round((a.cd - b.cd) / ((b.t - a.t) / 1000));
  await page.keyboard.press('p');
  const c1 = await ev(() => __game.state().special.ticksLeft);
  await page.waitForTimeout(1000);
  const c2 = await ev(() => __game.state().special.ticksLeft);
  await page.keyboard.press('p');
  out.pause = { paused: c1, after1s: c2 };
  const h1 = await ev(() => { game.hitPause = 40; return __game.state().special.ticksLeft; });
  await page.waitForTimeout(400);
  const h2 = await ev(() => ({ cd: __game.state().special.ticksLeft, hp: game.hitPause }));
  out.hitPause = { before: h1, during: h2.cd, hitPauseLeft: h2.hp };
  // reset on Play Again
  await page.keyboard.press('Delete');
  await page.waitForTimeout(2200);
  out.overScreen = await ev(() => __game.state().screen);
  const rb = await page.locator('#restartBtn').boundingBox();
  await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up();
  await page.waitForTimeout(300);
  out.playAgain = await ev(() => ({ screen: __game.state().screen, special: __game.state().special, envenomed: __game.state().envenomed, fleeing: __game.state().fleeing }));

  // 7. Holding C fires once; a press in the last 15 ticks is kept; earlier is "not yet".
  await fresh('green');
  await ev(() => __game.readySpecial());
  await page.keyboard.down('c');
  await page.waitForTimeout(300);
  const u1 = await ev(() => __game.state().special.uses);
  await ev(() => __game.readySpecial());
  await page.waitForTimeout(1200);
  const u2 = await ev(() => __game.state().special.uses);
  await page.keyboard.up('c');
  out.holdC = { usesAfterPress: u1, usesAfterHold1_2s: u2 };
  await ev(() => { game.special.cd = 10; });
  await pressC();
  await waitTicks(30);
  out.buffered = await ev(() => __game.state().special);
  await ev(() => { game.special.cd = 100; });
  await pressC();
  await waitTicks(5);
  out.notYet = await ev(() => __game.state().special);
  await waitTicks(100);
  out.notYetLater = await ev(() => __game.state().special);
  return out;
}
