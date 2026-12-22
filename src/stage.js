import * as THREE from 'three';
import { age, knock } from './story.js';
import { Letterpress } from './letterpress.js';
import { beats, lens } from './score.js';
import { Loom, filmPass, material, target, fullscreen } from './dynamics.js';
import { shadowVS, shadowFS, silkVS, silkFS } from './silk.js';
import { focusFS, blurFS, gradeFS } from './optics.js';

function makeStrip(nodes, count) {
  const g = new THREE.InstancedBufferGeometry();
  const coords = [],
    index = [];
  for (let i = 0; i < nodes; i++) {
    coords.push(i, -1, i, 1);
    let j = 2 * i;
    if (i) index.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  g.setAttribute('strip', new THREE.Float32BufferAttribute(coords, 2));
  g.setIndex(index);
  g.instanceCount = count;
  return g;
}
const uni = (value) => ({ value });
const filmTarget = (w, h) => target(w, h, THREE.HalfFloatType, true);

export class Stage {
  constructor(
    canvas,
    { count = 4096, nodes = 128, quality = 1, scale = 1, msaa = 4, seed = 973 } = {},
  ) {
    const r = (this.r = new THREE.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    }));
    r.autoClear = false;
    r.setClearColor(0, 0);
    if (!r.extensions.has('EXT_color_buffer_float'))
      throw Error('This piece needs WebGL 2 with float render targets.');
    this.camera = new THREE.PerspectiveCamera(29, 16 / 9, 0.04, 65);
    this.pass = filmPass();
    this.scale = scale;
    this.loom = new Loom(r, this.pass, count, nodes, seed);
    const side = quality ? 1536 : 768;
    this.light = filmTarget(side, side);
    this.beauty = filmTarget(1, 1);
    this.beauty.depthBuffer = true;
    this.beauty.samples = Math.min(r.capabilities.maxSamples, msaa);
    this.focused = filmTarget(1, 1);
    this.half = filmTarget(1, 1);
    this.halo = filmTarget(1, 1);
    this.small = filmTarget(1, 1);
    this.haze = filmTarget(1, 1);
    const u = (this.u = {
      ...this.loom.u,
      lightSize: uni(side),
      resolution: uni(new THREE.Vector2()),
      focal: uni(1),
      widthScale: uni(Math.pow(5120 / count, 0.22)),
      plane: uni(0),
      aperture: uni(1),
      shade: uni(this.light.texture),
    });
    const double = { side: THREE.DoubleSide, forceSinglePass: true };
    this.shadow = material(u, shadowVS, shadowFS, {
      ...double,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      transparent: true,
    });
    this.hair = material(u, silkVS, silkFS, { ...double, depthTest: true, depthWrite: true });
    this.mesh = new THREE.Mesh(makeStrip(nodes, count), this.hair);
    this.mesh.frustumCulled = false;
    this.focus = material(
      {
        source: uni(this.beauty.texture),
        size: u.resolution,
        plane: u.plane,
        aperture: u.aperture,
        quality: uni(quality),
      },
      fullscreen,
      focusFS,
    );
    this.blur = material({ source: uni(null), stepUV: uni(new THREE.Vector2()) }, fullscreen, blurFS);
    this.grade = material(
      {
        source: uni(this.focused.texture),
        halo: uni(this.halo.texture),
        haze: uni(this.haze.texture),
        size: u.resolution,
        T: u.T,
        exposure: uni(1),
        lettering: uni(null),
        hasLetters: uni(false),
      },
      fullscreen,
      gradeFS,
    );
    this.orbit = new THREE.Vector3(0, 0, 1);
    this.aim = new THREE.Vector3();
    this.words = new Letterpress();
    this.resize(canvas.width, canvas.height);
  }
  resize(width, height) {
    this.r.setSize(width, height, false);
    const w = Math.round(width * this.scale),
      h = Math.round(height * this.scale);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.u.resolution.value.set(w, h);
    this.u.focal.value = h * 0.5 * this.camera.projectionMatrix.elements[5];
    for (const f of [this.beauty, this.focused]) f.setSize(w, h);
    for (const f of [this.half, this.halo]) f.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    for (const f of [this.small, this.haze]) f.setSize(Math.ceil(w / 13), Math.ceil(h / 13));
  }
  simulate(time, reset = false) {
    const a = age(time);
    this.u.clockTime.value = time;
    knock(time, this.u.hit.value);
    this.loom.update(a, beats(a), reset);
  }
  position(time) {
    const [gate, yaw, pitch, roll, x, y, z, fstop, aperture] = lens(time);
    const cam = this.camera,
      ratio = cam.aspect;
    const rad = Math.PI / 180;
    // In portrait, place the two organisms diagonally above one another.
    const upright = ratio < 0.84;
    const framing = upright ? Math.max(1.78, 1.1 / ratio) : Math.max(1, 1.72 / ratio);
    const dist = 0.5 * gate * this.orbit.z * cam.projectionMatrix.elements[5] * framing;
    const az = yaw * rad + this.orbit.x,
      el = pitch * rad + this.orbit.y;
    this.aim.set(x, y, z);
    cam.position
      .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
      .multiplyScalar(dist)
      .add(this.aim);
    cam.lookAt(this.aim);
    cam.rotateZ(roll * rad + (upright ? Math.PI / 2 : 0));
    cam.updateMatrixWorld();
    this.focus.uniforms.plane.value = dist + fstop;
    this.focus.uniforms.aperture.value =
      (aperture * this.beauty.height) / 1080 / this.orbit.z / framing;
  }
  draw(time) {
    this.position(age(time));
    const { r, camera: cam, mesh, pass, blur } = this;
    mesh.material = this.shadow;
    r.setRenderTarget(this.light);
    r.clear();
    r.render(mesh, cam);
    mesh.material = this.hair;
    r.setRenderTarget(this.beauty);
    r.clear();
    r.render(mesh, cam);
    pass(r, this.focus, this.focused);
    function soften(from, to, x, y) {
      blur.uniforms.source.value = from.texture;
      blur.uniforms.stepUV.value.set(x / to.width, y / to.height);
      pass(r, blur, to);
    }
    soften(this.focused, this.half, 0.78, 0);
    soften(this.half, this.halo, 0, 0.78);
    soften(this.halo, this.small, 1.6, 0);
    soften(this.small, this.haze, 0, 1.6);
    this.words.draw(r, this.grade, time, this.u.resolution.value);
    pass(r, this.grade, null);
  }
  render(time, reset = false) {
    this.simulate(time, reset);
    this.draw(time);
  }
  dispose() {
    for (const o of [
      this.words,
      this.mesh.geometry,
      this.shadow,
      this.hair,
      this.loom,
      this.light,
      this.beauty,
      this.focused,
      this.half,
      this.halo,
      this.small,
      this.haze,
      this.focus,
      this.blur,
      this.grade,
      this.r,
    ])
      o.dispose();
  }
}
