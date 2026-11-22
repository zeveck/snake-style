// A roll through a crowd: one hit pause, one pop-up, at most three croaks.
async page => {
  await page.goto('http://127.0.0.1:8131/?test&god=1&wave=6');
  await page.waitForTimeout(1200);
  const box = await page.locator('#audioToggle').boundingBox();
  await page.mouse.move(box.x + 20, box.y + 20); await page.mouse.down(); await page.waitForTimeout(100); await page.mouse.up();
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2500);   // let the 300 frogs land
  await page.evaluate(() => {
    window.__played = []; const o = AudioEngine.play.bind(AudioEngine);
    AudioEngine.play = (n, opt) => { const ok = o(n, opt); if (ok) window.__played.push(n); return ok; };
    window.__pauses = 0; let last = 0;
    setInterval(() => { if (game.hitPause > 0 && game.hitPause !== last) window.__pauses++; last = game.hitPause; }, 4);
  });
  // find the densest direction and roll into it
  const dir = await page.evaluate(() => { const p = game.player; let l = 0, r = 0; for (const e of game.enemies) { if (Math.abs(e.y - p.y) < 60) { if (e.x < p.x && p.x - e.x < 250) l++; else if (e.x > p.x && e.x - p.x < 250) r++; } } return r >= l ? 'ArrowRight' : 'ArrowLeft'; });
  await page.keyboard.down(dir); await page.waitForTimeout(40); await page.keyboard.up(dir);
  const frogsBefore = await page.evaluate(() => game.enemies.length);
  await page.keyboard.press('z');
  await page.waitForTimeout(150);
  const mid = await page.evaluate(() => ({ popups: game.popups.length }));
  await page.waitForTimeout(500);
  return { frogsBefore, killed: frogsBefore - (await page.evaluate(() => game.enemies.length)), played: await page.evaluate(() => window.__played), popupsMid: mid.popups, hitPauses: await page.evaluate(() => window.__pauses) };
}
