# A Conversation in Threads · 暗号

一方敲两下，另一方回三下。片中有两次完全相同的问答，第二次改变了声音传来的地方。

## 打开作品

- 直接用浏览器打开 `Threads-Secret-Knock.html`，无需联网。设备需要支持 WebGL 2 和浮点颜色附件。画面出现后轻触开启配乐。按 R 从第一个节拍开始重播。
- 横屏观看与影片一致。窄屏会将两个形体改成上下排列，并把部分笔画改为纵排。拖动可以绕行，双指捏合可以变焦。按 T 可以隐藏或恢复文字。
- 第一程 56 秒。第二程保留丝线运动，文字退场，旋律再奏。回到原处后循环。影片取首程，含完整的十声敲击，建议戴耳机。
- `src/story.js` 管时间、字位和敲击。字母表在 `src/hand.js`，每四位数字是一对坐标，空格代表提笔。新增汉字需补笔画。竖屏坐标、游丝和笔锋在 `src/letterpress.js`。
- 调整字、时间或镜头后，先执行 `node cinema/conduct.mjs` 生成剪辑表、时钟和检查计划。若节奏有变化，同步更新配乐，再打包网页和重渲染。
- 用离线发行页可直接观看。下面提供编译、调试、录制和复核步骤。制作过程需要较大临时空间，另存好旧的 `silk.mkv` 和成片后再重新录制。

A folded copper whorl hears an answer in the dark. It pulls too hard. This time the answering voice reaches out first. By the time they let go, 4,626 of the 6,144 threads in the film have changed bodies.

## Play

Open **Threads-Secret-Knock.html** in a hardware-accelerated browser with WebGL 2 and floating-point render targets. Everything runs locally. The first tap enables the original stereo score. Headphones bring out the two voices exchanging sides. In portrait, the composition turns to fit the long axis of the phone.

The first 56 seconds follow the film. The installation runs a second, reciprocal passage back to the starting configuration. The material continues to integrate during the return. The second leg has no lettering. The score runs forward through both halves.

| Action | Control |
| --- | --- |
| Music on or off | Tap, click or M |
| Show or hide the words | T or open with `?text=off` |
| Disturb the fibres | Move the pointer, or hold Shift and drag |
| Look around | Drag with a mouse or one finger. The orbit slowly recentres on release |
| Zoom | Wheel or pinch |
| Pause or resume | Space |
| Seek | Left or right arrow for two seconds. Hold Shift for one frame |
| Return to the directed camera | Home |
| Start again | R |
| Full screen | F |

The browser chooses a profile and can lower pixel density under load. To lock a profile, append a query such as `?quality=full` to the file URL. A discrete GPU is recommended for the largest profile. The 60 fps specification applies to the film. Browser performance depends on hardware and window dimensions.

| Profile | Fibres | Points per fibre | Default use |
| --- | ---: | ---: | --- |
| light | 2,048 | 84 | Small devices and software WebGL |
| mobile | 3,072 | 104 | Touch devices |
| studio | 4,096 | 136 | Desktop |
| full | 6,144 | 208 | High-end installation |
| Film | 6,144 | 208 | 3,840 × 2,160 internal image resolved to 1,920 × 1,080 |

## Reuse the renderer

The source uses ES modules. Use Node.js 22 or newer and npm. Run the commands from the folder containing this file.

```sh
npm ci
npm run build
```

The build inlines the Three.js renderer, all GLSL, the player and the stereo MP3. The compiled HTML works with networking disabled. The source modules can also be imported by a bundler.

```js
import { Stage } from './src/stage.js';

const stage = new Stage(document.querySelector('canvas'), {
  count: 4096, nodes: 136, seed: 973, quality: 1, msaa: 4
});
stage.resize(1920, 1080);
stage.simulate(0, true);
let frame = 0;
function advance() {
  const t = frame / 60;
  if (frame > 0) stage.simulate(t);
  stage.draw(t);
  if (++frame < 3360) requestAnimationFrame(advance);
  else stage.dispose();
}
advance();
```

This example advances one film frame per callback. For a wall-clock driver use the accumulator in `src/main.js`. For a still at an arbitrary time call `stage.render(seconds, true)`. That resets velocity. To retain inertia across an edit, integrate the preceding frames before drawing. On the standalone page, `window.threads.seek(32.6)` cues the crest and `window.threads.pause()` toggles playback.

## Inside the work

| Module | Responsibility |
| --- | --- |
| `src/story.js` | Physical age, camera time, the paired rhythms and character directions |
| `src/hand.js`, `src/letterpress.js` | Original brush trajectories, changing pressure, free fibre ends and portrait layout |
| `cinema/conduct.mjs` | Derives the performance clock, beat sheet and edit list from the same timeline |
| `src/anatomy.js` | Rest curves, ribbed mantle, coiled shell, probes, transfer paths and shared knot |
| `src/dynamics.js` | Persistent per-fibre data, floating-point position buffers and a damped Verlet solver |
| `src/silk.js` | Instanced curved strips, light-space optical density, anisotropic lobes, transmission and pulses |
| `src/optics.js` | Signed focus blur, multiscale light diffusion, tone curve and dither |
| `src/score.js` | Body spacing, recoil, fusion, rebirth and the interpolated camera path |
| `src/stage.js` | Three.js geometry, render targets, passes, orbit and projection |
| `src/main.js` | Input, profiles, timing, context recovery and transport |
| `cinema/score.py` | Stereo synthesis, timed phrase and gesture cues, convolution room and dynamics |
| `cinema/record.mjs` | Fixed-step browser capture and lossless RGB negative |
| `cinema/plan.json` and `edit.vsh` | Film movements and frame-accurate video-shell assembly |

**Identity.** Each texture row holds a strand for its entire lifetime. Its index, pigment, stiffness variation and anatomical coordinate stay attached to the same ordered points. A transfer advances from tip to root, so one strand can be under tension between two rest shapes. The geometry and instance count stay fixed. Change the seed or the geometry functions to make related works.

**Mechanics.** The solver follows moving rest curves and projects edge-length error, local curvature and contact forces. The paired row and nearby rows of the same mantle repel each other. This is a local collision approximation. Distant rows can cross. Shape changes are art directed, and material history controls the lag and spring response.

**Light.** An additive light-space pass stores summed projected thickness and two depth moments. The hair shader estimates the fraction of material between the source and each point. This lets thin layers scatter light and thick folds occlude it without a solid proxy mesh. The signed defocus amount is stored with the lit image. The compositor then softens near and far strands and adds restrained diffusion. All geometry, lighting and backgrounds are procedural.

## Reproduce the film

The reference pipeline uses Linux, Chromium, FFmpeg with libx264 and AAC, [video-shell 0.2.2](https://github.com/LIghtJUNction/video-shell/releases/tag/v0.2.2), Python 3 with NumPy and SciPy, and an NVIDIA RTX 4060 Laptop GPU. Allow about 32 GB of working storage for the RGB negative, decoded edit cache and final output. The MP4 is delivered separately.

```sh
python3 -m pip install numpy scipy
npm ci
node cinema/conduct.mjs
npm run capture
npm run finish
```

Set `CHROME` to the Chromium executable if it is outside PATH. The capture tool reports the active adapter. On an NVIDIA system using X11 or XWayland, the flags used for the reference run were `CHROME_FLAGS="--ozone-platform=x11 --use-gl=angle --use-angle=gl-egl"` with the NVIDIA EGL provider selected. Other systems can use Chromium's own GPU selection. For a fast test run `END=120 N=3072 P=104 SCALE=1 OUT=short.mkv npm run capture`. Use an unused output name. The full edit expects `silk.mkv` with exactly 3,360 frames.

Capture runs the bundled work in Chromium, steps at 1/60 second, reads the resolved WebGL colour buffer and pipes raw pixels to a lossless encoder. The local frame receiver listens only on loopback for the duration of the render. The camera move continues across all eight edit regions. The final script builds a 48 kHz score when conversation.wav is absent and uses video-shell to cut, join, attach audio and export. Its local encoder adapter selects x264 medium, CRF 16, a 24 Mbit/s maximum with a 32 Mbit buffer, and 256 kbit/s AAC. It changes no system settings. GPU drivers and codec versions can affect pixels and file size.

The browser MP3 is included so a rebuild needs no audio toolchain. To change the music, edit `cinema/score.py`, then run

```sh
node cinema/conduct.mjs
python3 cinema/score.py
ffmpeg -y -i conversation.wav -c:a libmp3lame -b:a 192k -ar 48000 cinema/score.mp3
npm run build
```

## Checks

`npm test` builds the file, renders fifteen poses, checks canvas brightness and WebGL errors, and exercises playback, sound, orbit, zoom, stepping and portrait layout. Set `CHROME` when the browser is outside /usr/bin/chromium. The tests write into `previews/` by default.

`N=6144 P=208 npm run continuity` steps all 3,360 frames and periodically reads the entire live position texture to check numerical stability, spread and the final transfer count. Use the same GPU flags as capture. The timing includes GPU submission and periodic readback. It is independent of monitor refresh.

Run `python3 tests/verify-film.py Threads-Secret-Knock.mp4` to check the final duration, stream formats, frame cadence, picture continuity and decoded sound.

The Three.js license is included in the standalone HTML and in `THREE-LICENSE.txt`. No external pictures, video clips, fonts or sound samples are loaded.

## Review the code of knocks

Run `python3 tests/echo.py Threads-Secret-Knock.mp4` to compare impact levels, stereo position and changes in the light of each body. The first two taps and the last five come from the left. The first answer comes from the right. In the final answer, the shell itself carries the colder sound.

Run `PORTRAIT=1 W=390 OUT=portrait node tests/check.mjs` for a separate portrait study. `node tests/check.mjs 13.2 18.4 54.3` renders selected poses. `cinema/study.vsh` compares two alternate mixes using the first 384 frames of a 960×540 study with the same camera. Run `python3 cinema/score.py --study` to prepare its two opening cues. The delivered mix uses the closer wooden attack.

## License and credits

Original project code: [MIT](LICENSE), LIghtJUNction. Three.js retains its own [MIT notice](THREE-LICENSE.txt), also embedded in the offline HTML. The original synthesized soundtrack is included only as part of this artwork; the MIT code license does not relicense the soundtrack or any finished video. Installed build/test dependencies retain their respective licenses.
