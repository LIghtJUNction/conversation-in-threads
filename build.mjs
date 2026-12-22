import { build } from 'esbuild';
import { writeFile, readFile } from 'node:fs/promises';
const { outputFiles } = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: 'es2022',
  legalComments: 'none',
});
const license = await readFile('node_modules/three/LICENSE', 'utf8');
const music = (await readFile('cinema/score.mp3')).toString('base64');
const head = `<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><meta name="theme-color" content="#05060a"><title>A Conversation in Threads · 暗号</title>
<style>html,body{margin:0;height:100%;background:#05060a;color:#e6dfd6;font:16px/1.5 system-ui;overflow:hidden}canvas{display:block;width:100%;height:100%;touch-action:none}p{position:fixed;bottom:5%;left:5%;max-width:75%}</style></head>
<body><canvas aria-label="A Conversation in Threads. Drag to orbit. Move to stir the silk. Click for music. Scroll to zoom. T toggles ink. Space pauses. R restarts, F toggles full screen." tabindex="0"></canvas><audio id="score" preload="none" loop src="data:audio/mpeg;base64,${music}"></audio><!-- Three.js\n${license} --><script>`;
await writeFile(
  'Threads-Secret-Knock.html',
  head + outputFiles[0].text.replaceAll('</script', '<\\/script') + '</script></body></html>',
);
