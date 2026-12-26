const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const url = pathToFileURL(resolve(process.argv[2] || 'index.html')).href;
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    const errors = [];
    const p = await b.newPage({ viewport: { width: 800, height: 500 }, hasTouch: true });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 150));
    });
    // Step game time explicitly so software GPU speed cannot affect physics assertions.
    await p.addInitScript(() => {
      const native = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (fn) => (fn.name === 'frame' ? 0 : native(fn));
    });
    await p.goto(url);
    await p.waitForFunction(() => window.done);
    await p.click('#start');
    await p.waitForFunction(() => music.currentTime > 0);
    await p.keyboard.down('w');
    await p.evaluate(() => {
      for (let i = 0; i < 80; i++) tick(1 / 90);
    });
    await p.keyboard.up('w');
    assert(await p.evaluate(() => player.z < 7.5));
    await p.mouse.move(400, 200);
    await p.mouse.down();
    await p.mouse.move(570, 200);
    await p.mouse.up();
    assert(await p.evaluate(() => Math.abs(camYaw) > 1));
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => mode), 'paused');
    await p.click('#resume');
    await p.click('#sound');
    assert(await p.evaluate(() => music.paused));
    const r = await p.evaluate(() => {
      function advance(n) {
        for (let i = 0; i < n; i++) tick(1 / 90);
      }
      function to(x, z) {
        keys.clear();
        keys.add('KeyW');
        for (let i = 0; i < 1100; i++) {
          if (vehicleState === 'flying' || hypot(x - player.x, z - player.z) < 0.12) break;
          camYaw = Math.atan2(player.x - x, player.z - z);
          tick(1 / 90);
        }
        keys.clear();
        advance(18);
        return [x, z, player.x, player.z].map((n) => +n.toFixed(2));
      }
      home();
      const cottage = [to(-1, 3), to(-7, 1), to(-7, -5)];
      const wall = to(-15, -5);
      home();
      const peaks = [];
      held = true;
      press = 0.15;
      for (let n = 0; n < 3; n++) {
        let peak = 0;
        do {
          advance(1);
          peak = max(peak, player.jump);
        } while (player.jump > 0);
        peaks.push(peak);
      }
      held = false;
      home();
      const shore = [to(-1, 3), to(5, -6), to(11, -10), to(16, -14)];
      press = 0.16;
      advance(100);
      const called = vehicleState;
      advance(500);
      to(16, -19.35);
      const outbound = vehicleState;
      advance(1010);
      const atop = atSummit;
      paint(0.1);
      to(islandX, islandZ - 7.42);
      advance(1060);
      const back = !atSummit && vehicleState === 'docked';
      home();
      const bridge = [to(-1, 3), to(5, -6), to(7, -19), to(1, -34), to(0, -46), to(0, -58)];
      const unreachable = [];
      for (const m of moths) {
        atSummit = m.y > 30;
        if (blocked(m.x, m.z, height(m.x, m.z), 0.215)) unreachable.push([m.x, m.z]);
      }
      home();
      paint(0.016);
      return { cottage, wall, peaks, shore, called, outbound, atop, back, bridge, unreachable };
    });
    console.log(JSON.stringify(r));
    for (let [x, z, x1, z1] of [...r.cottage, ...r.shore, ...r.bridge])
      assert(Math.hypot(x - x1, z - z1) < 0.5);
    assert(r.wall[2] > -12.5);
    assert(r.peaks[0] < r.peaks[1] && r.peaks[1] < r.peaks[2]);
    assert.equal(r.called, 'landing');
    assert.equal(r.outbound, 'flying');
    assert(r.atop && r.back);
    assert.deepEqual(r.unreachable, []);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.tap('button[data-action="jump"]');
    assert(
      await p.evaluate(() => {
        tick(1 / 90);
        return player.jump > 0;
      }),
    );
    await p.tap('#pause');
    assert(await p.isVisible('#resume'));
    assert.deepEqual(errors, []);
    console.log('3D walk checks passed');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
