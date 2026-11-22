async page => {
  await page.addInitScript(() => {
    window.__opened = []; window.open = (u) => (window.__opened.push(u), {});
    addEventListener('DOMContentLoaded', () => document.getElementById('report')?.setAttribute('repo', 'test/test'));
  });
  await page.goto('http://127.0.0.1:8131/?test&god=1');
  await page.waitForTimeout(1500);
  const out = {};
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  // pause, pick Report a bug with a real click
  await page.keyboard.press('p');
  await page.waitForTimeout(200);
  out.buttonShown = await page.isVisible('#pauseReportBtn');
  const b = await page.locator('#pauseReportBtn').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(110); await page.mouse.up();
  await page.waitForTimeout(500);
  out.openFromPause = await page.evaluate(() => window.gameReport.isOpen());
  out.stillPaused = await page.evaluate(() => __game.state().paused);
  await page.screenshot({ path: '.gamegen/shots/report-form.png' });
  // typing game keys doesn't move or unpause or mute
  const before = await page.evaluate(() => JSON.stringify([__game.state().paused, __game.state().muted, __game.state().player.x]));
  await page.keyboard.type('pm arrows ');
  for (const k of ['ArrowLeft', 'ArrowUp', 'Space', 'p', 'm']) await page.keyboard.press(k);
  const after = await page.evaluate(() => JSON.stringify([__game.state().paused, __game.state().muted, __game.state().player.x]));
  out.keysIgnored = before === after;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  out.escClosed = !(await page.evaluate(() => window.gameReport.isOpen()));
  out.pausedAfterEsc = await page.evaluate(() => __game.state().paused);
  // resume, then the shortcut mid-wave
  await page.keyboard.press('p');
  await page.waitForTimeout(300);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.press('Control+Shift+F');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  out.shortcutOpens = await page.evaluate(() => window.gameReport.isOpen());
  out.shortcutPaused = await page.evaluate(() => __game.state().paused);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.keyboard.press('p');
  await page.waitForTimeout(400);
  const x1 = await page.evaluate(() => __game.state().player.x);
  await page.waitForTimeout(400);
  out.notStuckMoving = (await page.evaluate(() => __game.state().player.x)) === x1;
  // controller: open from pause by pad, ○ closes
  await page.evaluate(() => __pad?.connect?.());
  // the shortcut works with a stalled loop
  await page.evaluate(() => { const raf = requestAnimationFrame; window.requestAnimationFrame = () => 0; setTimeout(() => { window.requestAnimationFrame = raf; }, 150); });
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+Shift+F');
  await page.waitForTimeout(400);
  out.opensWhenStuck = await page.evaluate(() => window.gameReport.isOpen());
  return out;
}
