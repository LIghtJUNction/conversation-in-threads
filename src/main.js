import * as THREE from 'three';
import { Stage } from './stage.js';
import { DURATION } from './score.js';

const canvas = document.querySelector('canvas');
const sound = document.querySelector('#score');
const params = new URLSearchParams(location.search);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const profiles = {
  light: { count: 2048, nodes: 84, msaa: 2, quality: 0, pixels: 810 * 540 },
  mobile: { count: 3072, nodes: 104, msaa: 2, quality: 0, pixels: 1200 * 720 },
  studio: { count: 4096, nodes: 136, msaa: 4, quality: 1, pixels: 1920 * 1080 },
  full: { count: 6144, nodes: 208, msaa: 4, quality: 1, pixels: 2560 * 1440 },
};
function defaults() {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  });
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  if (
    ext &&
    /SwiftShader|llvmpipe|Software Rasterizer/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  )
    return 'light';
  const handheld = matchMedia('(pointer:coarse)').matches;
  const modest = navigator.hardwareConcurrency < 6;
  return handheld ? (modest ? 'light' : 'mobile') : modest ? 'mobile' : 'studio';
}

function exhibit() {
  const requested = params.get('quality');
  const preset = Object.hasOwn(profiles, requested) ? requested : defaults();
  const config = { ...profiles[preset] };
  const state = { phase: 0, paused: false, sound: false, dirty: true, reset: true, profile: preset };
  let pixelBudget = config.pixels;
  function dimensions() {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight);
    const scale = Math.min(devicePixelRatio, Math.sqrt(pixelBudget / (w * h)));
    return [Math.max(4, Math.round(w * scale)), Math.max(4, Math.round(h * scale))];
  }
  [canvas.width, canvas.height] = dimensions();
  const stage = new Stage(canvas, config);
  stage.words.enabled = params.get('text') !== 'off';
  const orbit = new THREE.Vector3(0, 0, 1),
    pointers = new Map(),
    ray = new THREE.Raycaster();
  const plane = new THREE.Plane(),
    normal = new THREE.Vector3(),
    position = new THREE.Vector3();
  let downTime = 0,
    distance = 0,
    pinch = 0,
    lockUntil = 0;
  const resize = () => {
    stage.resize(...dimensions());
    state.dirty = true;
  };
  addEventListener('resize', resize);
  function playAudio() {
    if (state.sound && !state.paused && !document.hidden) {
      sound.currentTime = state.phase % DURATION;
      sound.play().catch((e) => {
        if (e.name !== 'AbortError') {
          state.sound = false;
          console.warn('Audio', e.message);
        }
      });
    } else sound.pause();
  }
  const toggle = () => {
    state.sound = !state.sound;
    playAudio();
  };
  const pause = () => {
    state.paused = !state.paused;
    playAudio();
  };
  const locate = (phase) => {
    if (!Number.isFinite(phase)) return;
    const loop = 2 * DURATION;
    state.phase = ((phase % loop) + loop) % loop;
    state.dirty = state.reset = true;
    playAudio();
  };
  const time = () => DURATION - Math.abs(state.phase - DURATION);
  function flex(e, dx, dy, weight) {
    const cam = stage.camera;
    cam.getWorldDirection(normal);
    plane.setFromNormalAndCoplanarPoint(normal, stage.aim);
    ray.setFromCamera(
      { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 },
      cam,
    );
    if (ray.ray.intersectPlane(plane, position)) {
      const u = stage.loom.u;
      u.touch.value.set(...position.toArray(), weight);
      u.impulse.value
        .set(clamp(dx * 0.008, -0.25, 0.25), clamp(-dy * 0.008, -0.25, 0.25), 0.055)
        .applyQuaternion(cam.quaternion);
    }
  }
  function home() {
    orbit.set(0, 0, 1);
    stage.loom.u.touch.value.w = 0;
    state.dirty = true;
  }
  const span = () => {
    const [a, b] = pointers.values();
    return b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 1;
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    downTime = performance.now();
    distance = 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size > 1) {
      distance = 99;
      pinch = span();
    }
    flex(e, 0, 0, 1);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    const dx = p ? e.clientX - p.x : e.movementX,
      dy = p ? e.clientY - p.y : e.movementY;
    if (p) {
      p.x = e.clientX;
      p.y = e.clientY;
      distance += Math.abs(dx) + Math.abs(dy);
      if (pointers.size > 1) {
        let next = span();
        orbit.z = clamp((orbit.z * pinch) / next, 0.44, 2.55);
        pinch = next;
      } else if (!e.shiftKey) {
        orbit.x -= dx * 0.006;
        orbit.y = clamp(orbit.y + dy * 0.005, -0.91, 0.91);
      }
      state.dirty = true;
      lockUntil = performance.now() + 4400;
    }
    if (pointers.size < 2) flex(e, dx, dy, p ? 0.95 : 0.58);
  });
  function release(e) {
    pointers.delete(e.pointerId);
    if (e.type === 'pointerup' && distance < 8 && performance.now() - downTime < 440) toggle();
  }
  for (const key of ['pointerup', 'pointercancel']) canvas.addEventListener(key, release);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      orbit.z = clamp(orbit.z * Math.exp(e.deltaY * 0.00095), 0.44, 2.55);
      state.dirty = true;
    },
    { passive: false },
  );
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.code) {
      case 'Space':
        pause();
        break;
      case 'KeyT':
        stage.words.enabled = !stage.words.enabled;
        state.dirty = true;
        break;
      case 'KeyM':
        toggle();
        break;
      case 'KeyR':
        home();
        locate(0);
        break;
      case 'Home':
        home();
        break;
      case 'KeyF':
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.().catch(() => {});
        break;
      case 'ArrowRight':
        locate(state.phase + (e.shiftKey ? 1 / 60 : 2));
        break;
      case 'ArrowLeft':
        locate(state.phase - (e.shiftKey ? 1 / 60 : 2));
        break;
      default:
        return;
    }
    e.preventDefault();
  });
  // The first leg is the film. A second, reciprocal leg carries each
  // thread back home. This avoids cutting between two different anatomies.
  let last = 0,
    clock = 0,
    slow = 0;
  document.addEventListener('visibilitychange', () => {
    last = 0;
    playAudio();
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    last = 0;
    sound.pause();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    state.reset = state.dirty = true;
    last = 0;
    playAudio();
  });
  function tick(now) {
    requestAnimationFrame(tick);
    if (document.hidden || stage.r.getContext().isContextLost()) return;
    let dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (dt > 0.5) dt = 0.2;
    if (!state.paused) {
      if (state.sound && !sound.paused && sound.readyState >= 2) {
        let delta = sound.currentTime - (state.phase % DURATION);
        if (delta < -DURATION * 0.5) delta += DURATION;
        if (delta > DURATION * 0.5) delta -= DURATION;
        dt = Math.max(0, delta);
      }
      state.phase = (state.phase + dt) % (2 * DURATION);
      if (dt > 0.25) state.reset = true;
      if (!requested && dt > 0.044 && dt < 0.45) slow++;
      else slow = Math.max(0, slow - 1);
      if (slow > 36 && pixelBudget > 510000) {
        pixelBudget *= 0.7;
        slow = 0;
        resize();
      }
    }
    if (!state.paused && pointers.size === 0 && now > lockUntil) {
      orbit.x *= Math.exp(-dt * 1.1);
      orbit.y *= Math.exp(-dt * 1.1);
    }
    const moving = stage.orbit.distanceToSquared(orbit) > 1e-9;
    if (moving) stage.orbit.lerp(orbit, 1 - Math.exp(-Math.max(dt, 0.014) * 13));
    if (state.paused && !moving && !state.dirty) return;
    const t = time();
    if (state.reset) {
      clock = t;
      stage.simulate(t, true);
      state.reset = false;
    } else if (!state.paused) {
      // Fixed integration interval keeps the material constants stable
      // across variable frame rates. Limit catch-up work on small GPUs.
      const dist = t - clock;
      const n = Math.min(4, Math.floor(Math.abs(dist) * 60 + 0.00001));
      if (n > 0) {
        const step =
          Math.sign(dist) * Math.max(1 / 60, Math.abs(dist) > 4 / 60 ? Math.abs(dist) / n : 0);
        for (let j = 0; j < n; j++) {
          clock += step;
          stage.simulate(clock);
          stage.u.touch.value.w *= 0.896;
        }
      }
    }
    stage.words.returning = state.phase > DURATION;
    stage.draw(t);
    state.dirty = false;
  }
  requestAnimationFrame(tick);
  // Public transport for installations, cueing and regression checks.
  window.threads = {
    stage,
    seek: locate,
    home,
    pause,
    toggleSound: toggle,
    get time() {
      return time();
    },
    get paused() {
      return state.paused;
    },
    get profile() {
      return state.profile;
    },
  };
}
if (params.has('capture')) window.makeStage = (options) => new Stage(canvas, options);
else
  try {
    exhibit();
  } catch (error) {
    console.error(error);
    const message = document.createElement('p');
    message.textContent =
      'This work needs WebGL 2 and floating-point render targets. Enable hardware acceleration or open the accompanying film.';
    document.body.appendChild(message);
  }
