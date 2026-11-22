async page => {
  const out = {};
  const rate = async () => { const a = await page.evaluate(() => __game.ticks()); await page.waitForTimeout(2000); return (await page.evaluate(() => __game.ticks()) - a) / 2; };
  await page.keyboard.press('p');
  await page.waitForTimeout(300);
  const a = await page.evaluate(() => __game.ticks());
  await page.waitForTimeout(1000);
  out.pausedTicks = (await page.evaluate(() => __game.ticks())) - a;
  out.pausedState = await page.evaluate(() => __game.state().paused);
  // A click on the pause screen's background must not resume on desktop
  await page.mouse.click(100, 400);
  out.stillPausedAfterClick = await page.evaluate(() => __game.state().paused);
  await page.keyboard.press('p');
  await page.waitForTimeout(200);
  out.resumed = !(await page.evaluate(() => __game.state().paused));
  for (let round = 1; round <= 2; round++) {
    await page.keyboard.press('Delete');
    await page.waitForTimeout(400);
    out['dying' + round] = await page.evaluate(() => __game.state().screen + '/' + __game.state().dying);
    // mash Enter/x through the death: must not skip the game-over screen
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Enter'); await page.keyboard.press('x'); await page.waitForTimeout(60); }
    await page.waitForTimeout(800);
    out['screen' + round] = await page.evaluate(() => __game.state().screen);
    await page.waitForTimeout(900);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    out['after' + round] = await page.evaluate(() => __game.state().screen);
    out['rate' + round] = await rate();
  }
  return out;
}
