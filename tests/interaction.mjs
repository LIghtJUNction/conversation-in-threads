// Exercises the actual file:// build and fails on application or shader errors.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: process.env.CHROME_FLAGS?.split(' ') ?? [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage',
  ],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 832, height: 468 } });
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 1600));
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push('External dependency');
  });
  const entry = pathToFileURL('Threads-Secret-Knock.html');
  await page.goto(entry + '?quality=light');
  await page.waitForFunction(() => window.threads !== undefined);
  await page.keyboard.press('Space');
  await page.evaluate(() => window.threads.seek(5));
  await page.waitForTimeout(700);
  const read = () =>
    page.evaluate(() => {
      const a = window.threads,
        s = a.stage,
        el = document.getElementById('score');
      return {
        time: a.time,
        paused: a.paused,
        audio: !el.paused,
        error: el.error?.message,
        orbit: s.orbit.toArray(),
        gl: s.r.getContext().getError(),
        size: s.r.getSize(s.u.resolution.value.clone()).toArray(),
      };
    });
  let v = await read();
  console.log('Paused', v);
  assert(v.paused && Math.abs(v.time - 5) < 0.01 && v.gl === 0);
  if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/desktop.png' });
  // Artwork and its letter plane share the same deterministic clock.
  await page.evaluate(() => window.threads.seek(13.1));
  await page.waitForFunction(() => window.threads.stage.grade.uniforms.hasLetters.value);
  await page.keyboard.press('t');
  await page.waitForFunction(() => !window.threads.stage.grade.uniforms.hasLetters.value);
  await page.keyboard.press('t');
  await page.waitForFunction(() => window.threads.stage.grade.uniforms.hasLetters.value);
  await page.evaluate(() => window.threads.seek(112 - 13.1));
  await page.waitForFunction(() => !window.threads.stage.grade.uniforms.hasLetters.value);
  await page.evaluate(() => window.threads.seek(5));
  console.log('Calligraphy, mute and return leg passed.');
  await page.mouse.move(350, 215);
  await page.mouse.down();
  await page.mouse.move(480, 255);
  await page.mouse.up();
  await page.mouse.wheel(0, -165);
  await page.waitForTimeout(500);
  v = await read();
  console.log('Orbit', v);
  assert(Math.abs(v.orbit[0]) > 0.01 && v.orbit[2] < 1);
  await page.keyboard.press('r');
  await page.mouse.click(348, 195);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1350);
  v = await read();
  console.log('Sound', v);
  assert(!v.paused && v.audio && !v.error && v.time > 0);
  await page.keyboard.press('Space');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.threads.seek(54));
  await page.waitForTimeout(600);
  if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/portrait.png' });
  v = await read();
  console.log('Phone', v);
  assert(v.size[1] > v.size[0] && v.time === 54);
  await page.keyboard.press('ArrowRight');
  v = await read();
  assert(v.time === 56);
  await page.keyboard.press('Shift+ArrowLeft');
  v = await read();
  assert(Math.abs(v.time - (56 - 1 / 60)) < 0.00001);
  assert.deepEqual(errors, []);
  console.log('Interaction checks passed.');
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
}
