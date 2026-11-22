// Multi-touch checks: stick + buttons together, releasing one button keeps the other,
// stick value survives the tick, and a thumb 20 px from the bottom-left corner pulled down drops through a pad.
async page => {
  const cdp = await page.context().newCDPSession(page);
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const W = await page.evaluate(() => innerWidth), H = await page.evaluate(() => innerHeight);
  const roll = await page.locator('.roll-btn').boundingBox(), whip = await page.locator('.whip-btn').boundingBox();
  const R = { x: roll.x + roll.width / 2, y: roll.y + roll.height / 2, id: 2 };
  const Wp = { x: whip.x + whip.width / 2, y: whip.y + whip.height / 2, id: 3 };
  const out = {};
  // stick: thumb down at (120, H-120), push right
  let S = { x: 120, y: H - 120, id: 1 };
  await T('touchStart', [S]);
  await page.waitForTimeout(50);
  S = { ...S, x: 190 };
  await T('touchMove', [S]);
  await page.waitForTimeout(100);
  out.stickRight = await page.evaluate(() => __game.input());
  // hold roll + whip with the stick still held
  await T('touchStart', [S, R]);
  await page.waitForTimeout(40);
  await T('touchStart', [S, R, Wp]);
  await page.waitForTimeout(80);
  out.bothHeld = await page.evaluate(() => __game.input());
  // let go of roll only
  await T('touchEnd', [S, Wp]);
  await page.waitForTimeout(80);
  out.afterRollUp = await page.evaluate(() => __game.input());
  await T('touchEnd', [S]);
  await page.waitForTimeout(50);
  await T('touchEnd', []);
  await page.waitForTimeout(300);
  // resting near the centre never jumps or drops
  S = { x: 150, y: H - 150, id: 4 };
  await T('touchStart', [S]);
  let jumps = 0;
  for (let i = 0; i < 20; i++) {
    S = { ...S, x: 150 + (Math.random() * 2 - 1) * 20, y: H - 150 + (Math.random() * 2 - 1) * 20 };
    await T('touchMove', [S]);
    await page.waitForTimeout(30);
    const inp = await page.evaluate(() => __game.input());
    if (inp.y !== 0) jumps++;
  }
  await T('touchEnd', []);
  out.restingJumpsOrDrops = jumps;
  // wait until on a pad, then thumb 20 px from the bottom-left corner, pull down
  await page.waitForTimeout(600);
  const before = await page.evaluate(() => __game.state().player);
  S = { x: 20, y: H - 20, id: 5 };
  await T('touchStart', [S]);
  await page.waitForTimeout(30);
  S = { ...S, y: H - 20 + 60 };
  await T('touchMove', [S]);
  await page.waitForTimeout(500);
  await T('touchEnd', []);
  const after = await page.evaluate(() => __game.state().player);
  out.drop = { before, after };
  return out;
}
