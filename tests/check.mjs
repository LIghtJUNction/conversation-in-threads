import { chromium } from 'playwright-core';
import { writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const out = process.env.OUT || 'previews';
await mkdir(out, { recursive: true });
const faults = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage',
  ],
});
try {
  const page = await browser.newPage(
    process.env.PORTRAIT ? { viewport: { width: 390, height: 844 } } : {},
  );
  page.on('console', (m) => {
    if (m.type() === 'error') faults.push(m.text().slice(0, 1700));
  });
  page.on('pageerror', (m) => faults.push(m.message));
  await page.goto(pathToFileURL('Threads-Secret-Knock.html') + '?capture');
  const width = Number(process.env.W || 768),
    count = Number(process.env.N || 2304),
    nodes = Number(process.env.P || 96);
  console.log(
    await page.evaluate(
      ([w, count, nodes]) => {
        const s = (window.s = window.makeStage({ count, nodes, msaa: 4, quality: 1 }));
        s.resize(
          w,
          window.innerHeight > window.innerWidth ? Math.round((w * 844) / 390) : (w * 9) / 16,
        );
        const g = s.r.getContext();
        return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
      },
      [width, count, nodes],
    ),
  );
  for (const t of process.argv.length > 2
    ? process.argv.slice(2).map(Number)
    : [0, 3.5, 6.1, 10.3, 13.2, 15.8, 18.5, 21.3, 26, 32, 38.7, 45.8, 49.85, 52.2, 54.4]) {
    let st = performance.now();
    const frame = await page.evaluate((t) => {
      const s = window.s;
      s.render(t, true);
      const gl = s.r.getContext(),
        pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
      gl.readPixels(
        0,
        0,
        gl.drawingBufferWidth,
        gl.drawingBufferHeight,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels,
      );
      let lit = 0;
      for (let k = 0; k < pixels.length; k += 16)
        if (pixels[k] + pixels[k + 1] + pixels[k + 2] > 120) lit++;
      if (gl.getError() || lit < (0.005 * pixels.length) / 16) throw Error('Invalid frame at ' + t);
      return window.s.r.domElement.toDataURL('image/png').split(',')[1];
    }, t);
    console.log(t, Math.round(performance.now() - st), frame?.length);
    if (!frame) throw Error('No pixels');
    await writeFile(out + '/' + t + '.png', Buffer.from(frame, 'base64'));
  }
  if (faults.length) throw Error(faults.join('\n'));
} finally {
  await browser.close();
}
