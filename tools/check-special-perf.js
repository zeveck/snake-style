// Perf at wave 10 (1000 frogs) under 4x CPU throttle: plain, with one venom
// spit (Jade) and with one rattle (Blaze). Open with ?test&god=1.
// Usage: playwright-cli -s=<session> run-code --filename=tools/check-special-perf.js
async page => {
  const cdp = await page.context().newCDPSession(page);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const measure = async (snake, fire) => {
    let caught = null;
    await ev((s) => { game.selectedSnakeId = s; __game.goToWave(10); }, snake);
    await page.waitForTimeout(3000);           // the swarm lands
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await ev(() => __game.resetPerf());
    if (fire) {
      await page.waitForTimeout(1000);
      await ev(() => __game.readySpecial());
      await page.keyboard.press('c');
      await page.waitForTimeout(250);
      caught = await ev(() => ({ envenomed: __game.state().envenomed, fleeing: __game.state().fleeing }));
    }
    await page.waitForTimeout(fire ? 5000 : 6000);
    const r = await ev(() => ({ perf: __game.perf(), st: { wave: __game.state().wave, frogs: __game.state().frogsLeft, envenomed: __game.state().envenomed, fleeing: __game.state().fleeing, uses: __game.state().special.uses } }));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    return { ...r, caught };
  };
  return {
    plain: await measure('green', false),
    venom: await measure('green', true),
    rattle: await measure('orange', true),
  };
}
