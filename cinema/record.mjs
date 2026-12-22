// Run from the project root. The capture server is ephemeral and loopback-only.
// The web renderer is the exact, bundled artwork. Neither the OS compositor nor
// the browser UI is part of the image. Frame index drives the entire film.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
const E = process.env,
  key = randomUUID();
const opt = {
  width: +(E.W || 1920),
  count: +(E.N || 6144),
  nodes: +(E.P || 208),
  scale: +(E.SCALE || 2),
  msaa: +(E.MSAA || 4),
  quality: 1,
  start: +(E.START || 0),
  end: +(E.END || 3360),
  step: +(E.STEP || 1),
  variant: E.VARIANT || '',
};
opt.height = (opt.width * 9) / 16;
const out = E.OUT || 'silk.mkv';
if (existsSync(out)) throw Error('Choose a new OUT file');
if (
  !Number.isInteger(opt.height) ||
  !Number.isInteger(opt.step) ||
  opt.step < 1 ||
  opt.end <= opt.start
)
  throw Error('Invalid range or size');
const profile = mkdtempSync(join(tmpdir(), 'threadcam-'));
async function photograph(o) {
  const tell = (msg) => fetch('message', { method: 'POST', body: String(msg) });
  const native = console.error;
  console.error = (...args) => {
    tell(args.join(' '));
    native(...args);
  };
  try {
    const canvas = document.querySelector('canvas');
    canvas.width = o.width;
    canvas.height = o.height;
    const s = window.makeStage(o);
    s.resize(o.width, o.height);
    const gl = s.r.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    await tell(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const raw = new Uint8Array(o.width * o.height * 4);
    s.r.debug.onShaderError = (context, program, vs, fs) => {
      throw Error(
        [
          context.getProgramInfoLog(program),
          context.getShaderInfoLog(vs),
          context.getShaderInfoLog(fs),
        ].join(' '),
      );
    };
    if (o.variant === 'orbit') s.orbit.set(-0.85, -0.43, 2.4);
    let last = Math.max(0, o.start - 32);
    s.simulate(last / 60, true);
    for (let i = o.start; i < o.end; i += o.step) {
      // Pre-roll for an arbitrary in point. Large step values are only
      // for single image location scouting and intentionally reset history.
      if (i - last > 60) {
        s.simulate(i / 60, true);
        last = i;
      }
      while (last < i) s.simulate(++last / 60);
      s.draw(i / 60);
      gl.readPixels(0, 0, o.width, o.height, gl.RGBA, gl.UNSIGNED_BYTE, raw);
      const err = gl.getError();
      if (err || gl.isContextLost()) throw Error('WebGL error ' + err + ' at frame ' + i);
      if (i % 15 === 0) {
        let lit = 0;
        for (let k = 0; k < raw.length; k += 404) if (raw[k] + raw[k + 1] + raw[k + 2] > 120) lit++;
        if (lit < (0.005 * raw.length) / 404) throw Error('Insufficient lit samples at ' + i);
      }
      const ack = await fetch('pixels/' + i, { method: 'POST', body: raw });
      if (!ack.ok) throw Error('Broken encoder pipe');
    }
    await fetch('finished', { method: 'POST' });
  } catch (err) {
    await fetch('fault', { method: 'POST', body: err.stack || String(err) });
  }
}
const html = readFileSync('Threads-Secret-Knock.html', 'utf8').replace(
  '</body>',
  '<script>(' + photograph.toString() + ')(' + JSON.stringify(opt) + ')</script></body>',
);
const movie = spawn(
  E.FFMPEG || 'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-n',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    opt.width + 'x' + opt.height,
    '-r',
    '60',
    '-i',
    'pipe:0',
    '-vf',
    'vflip',
    '-c:v',
    'libx264rgb',
    '-threads',
    E.THREADS || '5',
    '-crf',
    '0',
    '-preset',
    'ultrafast',
    out,
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
);
let index = opt.start,
  started = Date.now(),
  stopping = false,
  chrome,
  watchdog;
function refreshDeadline() {
  clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    console.error('No capture progress for 120 seconds');
    finish(false);
  }, 120000);
}
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0].slice(2 + key.length);
  if (!req.url.startsWith('/' + key + '/')) {
    res.writeHead(404);
    return res.end();
  }
  refreshDeadline();
  if (!path) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  try {
    const data = [];
    for await (const d of req) data.push(d);
    const buf = Buffer.concat(data);
    if (path === 'message') {
      console.log(buf.toString());
      return res.end();
    }
    if (path === 'fault') throw Error(buf.toString());
    if (path === 'finished') {
      res.end();
      return finish(index >= opt.end);
    }
    if (path !== 'pixels/' + index || buf.length !== opt.width * opt.height * 4)
      throw Error('Incorrect frame ' + index);
    if (!movie.stdin.write(buf)) await once(movie.stdin, 'drain');
    if ((index - opt.start) % (60 * opt.step) === 0)
      console.log('frame', index, 'elapsed', ((Date.now() - started) / 1000).toFixed(2));
    index += opt.step;
    res.end('ok');
  } catch (e) {
    res.writeHead(500);
    res.end();
    console.error(e);
    finish(false);
  }
});
function finish(ok) {
  if (stopping) return;
  stopping = true;
  clearTimeout(watchdog);
  process.exitCode = ok ? 0 : 1;
  server.close();
  movie.stdin.end();
  chrome?.kill('SIGTERM');
  console.log(ok ? 'Captured' : 'Interrupted', index, opt.end);
}
movie.on('error', (e) => {
  console.error(e.message);
  finish(false);
});
movie.stdin.on('error', () => finish(false));
movie.on('exit', (code) => {
  if (code) {
    finish(false);
    process.exitCode = 1;
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const flags = [
  '--headless',
  '--enable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-extensions',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--force-color-profile=srgb',
  '--user-data-dir=' + profile,
  ...(E.CHROME_FLAGS || '').split(' ').filter(Boolean),
];
refreshDeadline();
chrome = spawn(
  E.CHROME || 'chromium',
  [...flags, 'http://127.0.0.1:' + server.address().port + '/' + key + '/?capture'],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);
chrome.on('error', (e) => {
  console.error(e.message);
  finish(false);
  rmSync(profile, { recursive: true, force: true });
});
chrome.on('exit', () => {
  if (!stopping) finish(false);
  rmSync(profile, { recursive: true, force: true });
});
process.on('SIGTERM', () => finish(false));
process.on('SIGINT', () => finish(false));
