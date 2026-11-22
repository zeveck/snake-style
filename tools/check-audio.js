async page => {
  const out = {};
  const box = await page.locator('#audioToggle').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.waitForTimeout(110); await page.mouse.up();
  await page.waitForTimeout(1500);
  out.title = await page.evaluate(() => __game.audioState());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  out.game = await page.evaluate(() => __game.audioState().music);
  // jump near the loop end: the seam should hand over and count a loop
  await page.evaluate(() => __game.seekMusic(131.628 - 4));
  await page.waitForTimeout(5500);
  out.afterSeam = await page.evaluate(() => __game.audioState().music);
  await page.keyboard.press('m');
  await page.waitForTimeout(300);
  out.afterM = await page.evaluate(() => ({ muted: __game.audioState().muted, playing: __game.audioState().music.playing }));
  await page.keyboard.press('m');
  await page.waitForTimeout(500);
  out.afterM2 = await page.evaluate(() => ({ muted: __game.audioState().muted, playing: __game.audioState().music.playing }));
  return out;
}
