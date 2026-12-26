// Run with Node and Playwright installed. Pass an optional path to an offline build.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const url = pathToFileURL(resolve(process.argv[2] || 'index.html')).href;
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.click('#start', { timeout: 10000 });
    await page.keyboard.down('d');
    await page.waitForFunction(() => player.x > 590);
    await page.keyboard.up('d');
    await page.keyboard.down('Space');
    await page.waitForFunction(() => player.z > 80);
    await page.keyboard.up('Space');
    await page.click('#pause');
    assert.equal(await page.evaluate(() => mode), 'pause');
    await page.click('#resume');
    await page.waitForFunction(() => music.currentTime > 0);
    await page.click('#sound');
    assert(await page.evaluate(() => music.paused));
    await page.click('#sound');
    await page.waitForFunction(() => !music.paused);
    const journey = await page.evaluate(() => {
      // Simulate continuous input using the same 120 Hz steps as gameplay.
      const run = (seconds, buttons, until = () => false) => {
        keys.clear();
        buttons.forEach((k) => keys.add(k));
        for (let i = 0; i < seconds * 120 && mode === 'play' && !until(); i++) tick(1 / 120);
        layout(true);
        paint();
        return room.id;
      };
      enter(1);
      const path = [run(6, ['left'], () => room.id === 0 && !transition)];
      for (let i = 1; i <= 6; i++) path.push(run(25, ['right'], () => room.id === i && !transition));
      run(12, ['right']);
      const end = mode;
      mode = 'play';
      enter(6, -1);
      for (let i = 5; i >= 0; i--) path.push(run(20, ['left'], () => room.id === i && !transition));
      enter(4);
      run(3, ['right', 'jump']);
      const called = arrival >= 0;
      run(18, ['right', 'jump'], () => room.id === 5);
      const boarded = room.id === 5;
      enter(1);
      jumpBuffer = 0.14;
      let peaks = [];
      for (let i = 0; i < 3; i++) {
        run(2, ['jump'], () => player.vz < 0);
        peaks.push(player.z);
        run(2, ['jump'], () => !player.z);
      }
      // Check every pickup with a stationary bounce, including the lake's last one.
      for (const r of rooms) {
        for (const l of r.lights) {
          enter(r.id);
          player.x = l.x * r.width;
          if (r.id === 4) arrival = 5;
          run(4, ['jump']);
        }
      }
      keys.clear();
      return { path, end, peaks, called, boarded, count: collected() };
    });
    console.log(journey);
    assert.deepEqual(journey.path, [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0]);
    assert.equal(journey.end, 'end');
    assert(journey.peaks[0] < journey.peaks[1] && journey.peaks[1] < journey.peaks[2]);
    assert(journey.called && journey.boarded);
    assert.equal(journey.count, 21);
    const mobile = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    mobile.on('pageerror', (e) => errors.push(e.message));
    await mobile.goto(url);
    await mobile.tap('#start');
    await mobile.tap('[data-action=jump]');
    await mobile.waitForFunction(() => player.z > 50, null, { timeout: 3000 });
    await mobile.tap('#pause');
    assert(await mobile.isVisible('#resume'));
    assert.deepEqual(errors, []);
    console.log('Desktop and mobile smoke checks passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
