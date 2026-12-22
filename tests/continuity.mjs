// Headless integration run with a real GPU, no screen or network access needed.
// Checks the running solver state (including transfer weights), not reset poses.
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
const key = randomUUID(),
  cache = mkdtempSync(join(tmpdir(), 'threads-test-'));
const env = process.env;
const options = {
  count: +(env.N || 4096),
  nodes: +(env.P || 136),
  width: +(env.W || 1920),
  frames: +(env.FRAMES || 3360),
};
async function verify(opts) {
  const send = (body) => fetch('result', { method: 'POST', body: JSON.stringify(body) });
  try {
    const { count, nodes, width, frames } = opts;
    const s = window.makeStage(opts);
    s.resize(width, Math.round((width * 9) / 16));
    const g = s.r.getContext(),
      pixels = new Float32Array(count * nodes * 4);
    const ext = g.getExtension('WEBGL_debug_renderer_info');
    const adapter = ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER);
    let changed = 0,
      maxRadius = 0,
      checks = 0,
      invalid = 0;
    function inspect() {
      s.r.readRenderTargetPixels(s.loom.live, 0, 0, nodes, count, pixels);
      if (g.getError() || g.isContextLost()) throw Error('GL fault at sample ' + checks);
      changed = 0;
      let spread = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const x = pixels[i],
          y = pixels[i + 1],
          z = pixels[i + 2],
          transfer = pixels[i + 3];
        const d = x * x + y * y + z * z;
        if (!Number.isFinite(d + transfer) || d > 64 || transfer < 0 || transfer > 1) invalid++;
        maxRadius = Math.max(Math.sqrt(d), maxRadius);
        spread += d;
        if (transfer === 1 && i % (nodes * 4) === 0) changed++;
      }
      if (spread / (nodes * count) < 0.2) throw Error('Collapsed positions');
      checks++;
    }
    // Drain before the timer. Include drawing, sample readback and
    // submission in the measurement. This is not a display refresh test.
    s.render(0, true);
    inspect();
    const begin = performance.now();
    for (let i = 1; i < frames; i++) {
      s.render(i / 60);
      if (i % 180 === 0 || i === frames - 1) inspect();
      if (i % 90 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    const seconds = (performance.now() - begin) / 1000;
    if (invalid || (frames >= 2600 && (changed < count * 0.7 || changed > count * 0.8)))
      throw Error('Invalid vertices or exchange count ' + [invalid, changed]);
    await send({
      ok: true,
      adapter,
      seconds,
      checks,
      invalid,
      changed,
      maxRadius,
      framesPerSecond: (frames - 1) / seconds,
      ...opts,
    });
  } catch (e) {
    await send({ ok: false, error: e.message });
  }
}
const film = readFileSync('Threads-Secret-Knock.html', 'utf8').replace(
  '</body>',
  '<script>(' + verify.toString() + ')(' + JSON.stringify(options) + ')</script></body>',
);
let ok = false;
const server = createServer(async (req, res) => {
  if (!req.url.startsWith('/' + key + '/')) {
    res.writeHead(404);
    res.end();
    return;
  }
  if (req.method === 'GET') {
    res.setHeader('Content-Type', 'text/html');
    res.end(film);
    return;
  }
  const data = [];
  for await (const d of req) data.push(d);
  const result = JSON.parse(Buffer.concat(data));
  ok = result.ok;
  console.log(result);
  res.end();
  server.close();
  browser.kill();
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = spawn(
  env.CHROME || 'chromium',
  [
    '--headless',
    '--enable-gpu',
    '--no-first-run',
    '--disable-extensions',
    '--disable-background-networking',
    '--user-data-dir=' + cache,
    ...(env.CHROME_FLAGS || '').split(' ').filter(Boolean),
    'http://127.0.0.1:' + server.address().port + '/' + key + '/?capture',
  ],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);
const timeout = setTimeout(() => browser.kill(), 300000);
await once(browser, 'exit');
clearTimeout(timeout);
server.close();
rmSync(cache, { recursive: true, force: true });
if (!ok) process.exitCode = 1;
