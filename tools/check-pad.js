// Controller-only run: title -> settings -> start -> play -> pause -> resume (no whip leak) -> die -> game over -> title.
async page => {
  const press = async (i, ms = 80) => { await page.evaluate((i) => __pad.button(i, true), i); await page.waitForTimeout(ms); await page.evaluate((i) => __pad.button(i, false), i); await page.waitForTimeout(80); };
  const st = () => page.evaluate(() => __game.state());
  const out = {};
  await page.evaluate(() => __pad.connect());
  await press(15); // d-pad right: pick Blaze
  out.title = await st();
  await press(13); await press(13); // down to Settings
  out.focusSettings = (await st()).focus;
  await press(0); // open Settings
  out.settingsOpen = (await st()).focus;
  await press(15); await press(15); // overall +10
  out.overall = await page.evaluate(() => document.getElementById('overallVolume').value);
  await press(1); // back closes
  out.afterBack = (await st()).focus;
  await press(8); // Create: mute toggle without a gesture -> hint, stays muted
  out.soundHint = await page.evaluate(() => ({ muted: __game.state().muted, hint: !document.getElementById('soundHintTitle').hidden }));
  await press(12); await press(12); // up to Start
  out.focusStart = (await st()).focus;
  await page.evaluate(() => __pad.button(0, true)); await page.waitForTimeout(300); // hold ✕ through the start
  out.started = (await st()).screen;
  out.inputWhileHeld = await page.evaluate(() => __game.input());
  await page.evaluate(() => __pad.button(0, false)); await page.waitForTimeout(100);
  // play a little: move right, whip
  await page.evaluate(() => __pad.stick(1, 0)); await page.waitForTimeout(400); await page.evaluate(() => __pad.stick(0, 0));
  out.moved = (await st()).player.x;
  // △ / Y: the special, once (Blaze's rattle); the chip and hint bar show △
  const usesBefore = (await st()).special.uses;
  await press(3);
  await page.waitForTimeout(150);
  out.special = { before: usesBefore, after: (await st()).special.uses, id: (await st()).special.id,
    chipGlyph: await page.evaluate(() => !!document.querySelector('#specialChip [aria-label="triangle"]')),
    hintGlyph: await page.evaluate(() => [...document.querySelectorAll('#desktopControls .hint-pad .hint-pair')].some(p => p.querySelector('[aria-label="triangle"]') && /Rattle/.test(p.innerText))) };
  await press(9); // Options: pause
  out.paused = (await st()).paused;
  out.pauseFocus = (await st()).focus;
  await page.screenshot({ path: '.gamegen/shots/pad-pause.png' });
  // ○ resumes, and must not whip
  await page.evaluate(() => __pad.button(1, true)); await page.waitForTimeout(250);
  out.resumedByCircle = !(await st()).paused;
  out.stateAfterCircle = (await st()).player.state;
  out.inputAfterCircle = await page.evaluate(() => __game.input());
  await page.evaluate(() => __pad.button(1, false)); await page.waitForTimeout(100);
  // disconnect mid-wave pauses
  await page.evaluate(() => __pad.disconnect()); await page.waitForTimeout(200);
  out.disconnect = await page.evaluate(() => ({ paused: __game.state().paused, line: !document.getElementById('padLostLine').hidden }));
  await page.evaluate(() => __pad.connect()); await page.waitForTimeout(100);
  await press(9); // resume
  // die (test only) and drive game over
  await page.keyboard.press('Delete');
  await page.evaluate(() => __pad.connect());
  await press(2); // touch the pad so it's the last input
  await page.waitForTimeout(1300);
  out.go = await st();
  await press(0); // guard: too soon? (only 0.8 s after the screen)
  await page.waitForTimeout(700);
  await press(13); // to row 2? already there; move left to Return to Title
  await press(14);
  out.goFocus = (await st()).focus;
  await page.screenshot({ path: '.gamegen/shots/pad-gameover.png' });
  await press(0);
  await page.waitForTimeout(300);
  out.backToTitle = (await st()).screen;
  return out;
}
