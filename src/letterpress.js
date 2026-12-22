// Lettering is geometry in the scene's last optical plane. No platform
// font, texture atlas or DOM is used. A knot vector defines the ductus of a
// stroke. At either end of a phrase it unspools into its speaker's filaments.
import * as THREE from 'three';
import { material } from './dynamics.js';
import { hand } from './hand.js';
import { lines } from './story.js';

const vs = `
precision highp float;
in vec3 position;  // em coordinates and local brush pressure
in vec4 ductus;    // normal, signed radius coordinate, stroke progress
in vec4 phase;     // delay, character index, fibre seed, hair layer
uniform vec2 size;
uniform vec4 box;  // centre xy, em, angle
uniform vec2 pin;
uniform vec3 tick; // seconds since in, seconds until out, global time
uniform vec2 moveBy;
uniform float pain;
uniform vec2 flourish;
out vec4 pen;
out vec4 stain;
void main(){
  float delay=phase.x,i=phase.y,seed=phase.z,layer=phase.w;
  float q=ductus.w;
  float t=tick.z;
  float on=tick.x-delay, off=tick.y+delay*.43-.115;
  // Only particular strokes carry a long free end beyond the letter.
  if(layer>1.5){
    float step=layer-2.;
    float curl=sin(3.14159*q);
    float pulse=sin(t*2.+i+q*4.);
    float strength=smoothstep(.13,.62,on-.31*q)*smoothstep(.0,.53,off-.045*q);
    float beta=box.w;
    vec2 start=position.xy;
    start+=vec2(.009*cos(t*1.8+i),.042*sin(t*1.43+i*.98+3.*delay)+.018*sin(3.1*i));
    vec2 p=box.xy+mat2(cos(beta),sin(beta),-sin(beta),cos(beta))*start*box.z+moveBy;
    vec2 bow=vec2(q, (1.-exp(-6.*q))*.22+curl*(.17+.1*pulse)) * flourish;
    p+=box.z*(bow+vec2(.0,1.)*curl*(step*.019+.045*sin(q*4.3+t*2.+step*.73)));
    vec2 n=normalize(vec2(-flourish.y*(.17*cos(q*3.14)*3.14+1.32*exp(-6.*q)),flourish.x));
    p+=n*ductus.z*max(.42,box.z*.0072*(1.-q));
    pen=vec4(ductus.z,q,seed,1.);
    stain=vec4(strength*pow(1.-q,.68),.27,i,0.);
    gl_Position=vec4(p/size*vec2(2.,-2.)+vec2(-1.,1.),0,1);
    return;
  }
  float progress=smoothstep(-.09,.394,on-.088*q);
  float draw=smoothstep(-.03,.16,on-.14*q)*smoothstep(-.08,.24,off);
  float released=1.-smoothstep(-.03,.359,off-.046*(1.-q));
  float pulling=max(released,1.-progress);
  float strum=sin(t*1.43+i*.98+3.*phase.x);
  float k=box.w+.049*sin(i*4.85)+.012*strum;
  mat2 rotate=mat2(cos(k),sin(k),-sin(k),cos(k));
  vec2 em=position.xy;
  em.y+=.042*strum+.018*sin(3.1*i);
  em.x+=.009*cos(t*1.8+i);
  float jolt=pain*(.08*exp(-4.*tick.x)+.004);
  em+=jolt*vec2(cos(t*31.+q),sin(t*28.+q));
  vec2 p=box.xy+rotate*em*box.z+moveBy;
  vec2 n=rotate*ductus.xy;
  float hair=sin(seed*67.+t+2.*q);
  // Keep a hair outside the mass of ink. Its offset grows as tension rises.
  float spread=layer*(1.14+.65*hair)*position.z;
  float width=layer==0.?max(.71/box.z,position.z):max(0.36/box.z,.0034);
  vec2 v=pin-p;
  float dist=max(1.,length(v));
  vec2 side=vec2(-v.y,v.x)/dist;
  float f=clamp(pulling*(.64+.33*seed+.14*sin(q*3.+seed*41.)),0.,1.);
  float bow=sin(f*3.14159);
  p.x+=pain*box.z*.31*(.5-seed)*sin(11.*tick.x)*exp(-1.62*tick.x);
  p+=v*f+side*box.z*bow*(.33*sin(seed*31.+q*1.9+t)+.38*cos(seed*17.+q));
  p+=side*box.z*bow*(1.+pain)*.43*(seed-.5);
  float scale=1.-smoothstep(.0,.64,pulling)*.91;
  p+=box.z*n*(ductus.z*width*scale+spread);
  // The bright front walks from one end of a stroke to the other.
  float spark=exp(-75.*pow(abs(on-.33*q-.28),2.));
  pen=vec4(ductus.z,q,seed,layer);
  stain=vec4(draw*(1.-smoothstep(.37,.94,pulling)),spark,i,position.z);
  gl_Position=vec4(p/size*vec2(2.,-2.)+vec2(-1.,1.),0,1);
}`;
const fs = `
precision highp float;
in vec4 pen;
in vec4 stain;
uniform float family;
uniform vec3 tick;
out vec4 pixel;
void main(){
  float d=pen.x, q=pen.y, seed=pen.z;
  float fibre=d*36.+sin(q*5.+seed*8.)*1.87;
  float edge=abs(d);
  float w=clamp(fwidth(d)*.65,.028,1.);
  float coverage=1.-smoothstep(1.-w,1.+w,edge);
  float textureV=sin(fibre)*cos(fibre*.72+seed);
  float gleam=pow(.5+.5*cos(d*5.+q*7.+seed*24.-tick.z*2.),4.);
  float split=smoothstep(.5,1.,edge)*smoothstep(.0,.45,1.-w);
  float ink=1.-split*max(textureV,0.)*.86;
  float top=pen.w==0.?1.:.42;
  vec3 copper=vec3(1.,.746,.466), jade=vec3(.49,.836,1.);
  float value=family>1.5?smoothstep(.0,4.,stain.z+.53*sin(q*4.)):family;
  vec3 c=mix(copper,jade,value);
  c=mix(c,vec3(1.,.995,.956),clamp(.35+stain.y*.73+.21*gleam-.24*edge+.12*sin(q*6.+seed*9.),0.,1.));
  c*=.97+.042*textureV*(1.-w)+.035*gleam;
  pixel=vec4(c,coverage*ink*stain.x*top);
}`;
const flowVS = `
precision highp float;
in vec3 position;
uniform vec2 size,pin;
uniform vec4 box;
uniform vec3 tick;
uniform float pain;
uniform vec2 moveBy;
out float alpha;
void main(){
  float u=position.x, seed=position.y, side=position.z;
  float age=tick.x, left=tick.y;
  float past=step(left,age);
  float r=min(age,left);
  float w=smoothstep(.0,.49,r);
  float flash=(1.-smoothstep(.31,1.13,r))*smoothstep(.0,.17,r);
  float h=box.z*(seed-.5), t=tick.z;
  vec2 a=box.xy+moveBy+box.z*vec2((seed-.5)*1.32,.18*cos(seed*63.+t));
  vec2 dir=pin-a;
  vec2 perp=normalize(vec2(-dir.y,dir.x)+.01);
  float l=u;
  float arc=sin(l*3.141593);
  vec2 p=mix(a,pin,l);
  float height=box.z*(.24+.4*pain)*sin(l*6.+t*3.+seed*4.);
  p+=perp*arc*(height+.72*h+.12*box.z*sin(l*12.+seed*21.+t));
  p+=perp*side*min(size.x,size.y)*(.00045+.00056*seed);
  float pass=exp(-20.*pow(abs(u-mix(1.-w,w,past)),2.));
  alpha=flash*arc*(.49+.69*pass)*(.65+.35*sin(seed*45.));
  gl_Position=vec4(p/size*vec2(2.,-2.)+vec2(-1.,1.),0,1);
}`;
const flowFS = `
precision highp float;
in float alpha;
uniform float family;
out vec4 pixel;
void main(){
  pixel=vec4(mix(vec3(1.,.67,.39),vec3(.48,.85,1.),min(1.,family)),alpha);
}`;
function paths(geom, attrs, idx) {
  for (const [name, values] of Object.entries(attrs))
    geom.setAttribute(name, new THREE.Float32BufferAttribute(values, name === 'position' ? 3 : 4));
  geom.setIndex(idx);
  return geom;
}
function pair(ids, n) {
  ids.push(n - 2, n - 1, n, n, n - 1, n + 1);
}
function bridges() {
  const position = [],
    ids = [];
  for (let i = 0; i < 17; i++)
    for (let j = 0; j <= 54; j++) {
      if (j) pair(ids, position.length / 3);
      for (let s of [-1, 1]) position.push(j / 54, (i + 0.5) / 17, s);
    }
  return paths(new THREE.BufferGeometry(), { position }, ids);
}
// Cut a corner only where a brush could have turned without lifting.
function stroke(raw) {
  if (!raw || raw.length % 4 || raw.length < 8) throw Error('Malformed stroke ' + raw);
  const nodes = raw.match(/..../g).map((s) => new THREE.Vector2(+s.slice(0, 2), +s.slice(2)));
  const path = new THREE.CurvePath();
  let p = nodes[0];
  for (let i = 1; i < nodes.length - 1; i++) {
    const c = nodes[i],
      next = nodes[i + 1];
    const f = Math.min(8, c.distanceTo(p) * 0.39, next.distanceTo(c) * 0.35);
    const a = c.clone().lerp(p, f / c.distanceTo(p));
    const b = c.clone().lerp(next, f / c.distanceTo(next));
    path.add(new THREE.LineCurve(p, a));
    path.add(new THREE.QuadraticBezierCurve(a, c, b));
    p = b;
  }
  path.add(new THREE.LineCurve(p, nodes.at(-1)));
  return path;
}
const flicks = {
  我敲了两下: [3, 4, 1.73, 1.24],
  黑暗回了三下: [4, 2, 1.92, -0.89],
  我怕它走: [3, 5, 1.89, 0.37],
  疼: [0, 9, 1.16, 1.08],
  对不起: [2, 5, 1.35, -0.39],
  别走: [1, 5, 1.67, -0.95],
  分你一根: [2, 0, 1.55, -0.96],
  我的也给你: [1, 5, 2.6, 0.66],
  松手试试: [1, 2, 1.99, -0.99],
  我又敲了两下: [4, 4, 1.56, 1.19],
  那三下: [1, 2, 1.7, -1.08],
  响在我胸口: [4, 2, 1.28, -0.76],
};
function setType(cue) {
  const chars = Array.from(cue[2]),
    hero = cue[10],
    vertical = cue[11] === 'column';
  const position = [],
    ductus = [],
    phase = [],
    ids = [];
  let token = 0;
  const sizes = chars.map((g, i) => (hero === i && chars.length > 1 ? 1.38 : 1));
  const total = sizes.reduce((a, b) => a + b, 0);
  let advance = -total * 0.5;
  chars.forEach((ch, i) => {
    const size = sizes[i],
      centre = (advance + 0.5 * size) * 1.055;
    advance += size;
    const glyph = hand[ch];
    if (!glyph) throw Error('No master for ' + ch);
    const strokes = glyph.split(' ');
    strokes.forEach((raw, num) => {
      const path = stroke(raw),
        length = path.getLength(),
        n = Math.ceil(10 + 0.58 * length);
      const seed = (++token * 1.618033989) % 1;
      const order = i;
      const delay = (0.237 * order) / Math.max(1, chars.length - 1) + (0.108 * num) / strokes.length;
      const dir = path.getPoint(1).sub(path.getPoint(0));
      const flick = dir.x < -9 || dir.y > 40;
      const flickDef = flicks[cue[2]];
      if (flickDef && flickDef[0] === i && flickDef[1] === num) {
        const tip = path.getPoint(1);
        for (let line = 0; line < 7; line++)
          for (let j = 0; j <= 60; j++) {
            if (j) pair(ids, position.length / 3);
            for (let sign of [-1, 1]) {
              position.push(
                (tip.x - 50 + 0.096 * (50 - tip.y)) * 0.01 * size + (vertical ? 0 : centre),
                (tip.y - 50) * 0.01 * size + (vertical ? centre : 0),
                0,
              );
              ductus.push(0, 0, sign, j / 60);
              phase.push(delay, i, seed, 2 + line);
            }
          }
      }
      for (const layer of [0, -1, 1]) {
        for (let j = 0; j <= n; j++) {
          if (j) pair(ids, position.length / 3);
          const q = j / n;
          const p = path.getPoint(q),
            tangent = path.getTangent(q);
          const nib = Math.abs(0.8 * tangent.y - 0.6 * tangent.x);
          const pressure =
            (0.6 + 0.51 * nib + 0.29 * Math.sin(q * 5.4 + seed * 9)) *
            (0.8 + 0.2 * Math.min(length / 18, 1));
          const tip =
            0.17 +
            0.83 * Math.min(1, Math.pow(q * 9, 0.46), Math.pow((1 - q) * (flick ? 3 : 12), 0.68));
          const rad = (0.033 + 0.013 * (seed - 0.5)) * pressure * tip * size;
          const a = (p.x - 50 + 0.096 * (50 - p.y) + 0.4 * Math.sin(8 * q + seed)) * 0.01 * size;
          const b =
            (p.y - 50 + 0.018 * (p.x - 50) + 0.62 * Math.sin(6 * q + seed * 47)) * size * 0.01;
          for (const sign of [-1, 1]) {
            position.push(a + (vertical ? 0 : centre), b + (vertical ? centre : 0), rad);
            ductus.push(-tangent.y, tangent.x, sign, q);
            phase.push(delay, i, seed, layer);
          }
        }
      }
    });
  });
  const geom = paths(new THREE.BufferGeometry(), { position, ductus, phase }, ids);
  geom.ems = total;
  return geom;
}
const uni = (value) => ({ value });
export class Letterpress {
  constructor() {
    this.enabled = true;
    this.returning = false;
    this.paper = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, samples: 4 });
    this.uniforms = {
      flourish: uni(new THREE.Vector2()),
      size: uni(new THREE.Vector2()),
      box: uni(new THREE.Vector4()),
      pin: uni(new THREE.Vector2()),
      tick: uni(new THREE.Vector3()),
      moveBy: uni(new THREE.Vector2()),
      family: uni(0),
      pain: uni(0),
    };
    const opts = {
      side: THREE.DoubleSide,
      transparent: true,
      forceSinglePass: true,
      blending: THREE.NormalBlending,
    };
    this.ink = material(this.uniforms, vs, fs, opts);
    this.silk = material(this.uniforms, flowVS, flowFS, opts);
    this.type = lines.map(setType);
    this.vertical = new Map(
      [2, 3, 7, 9].map((i) => {
        const cue = [...lines[i]];
        cue[11] = 'column';
        cue[9] = 0;
        return [i, setType(cue)];
      }),
    );
    this.camera = new THREE.Camera();
    this.mesh = new THREE.Mesh(this.type[0], this.ink);
    this.flow = new THREE.Mesh(bridges(), this.silk);
    this.mesh.frustumCulled = this.flow.frustumCulled = false;
  }
  draw(r, grade, t, size) {
    const u = this.uniforms,
      [w, h] = size.toArray();
    const portrait = w / h < 0.84;
    // GPU holds a premultiplied layer. It is filtered at the same
    // resolution as the physical fibres, before resolving to display size.
    const mask = grade.uniforms.lettering;
    const live = grade.uniforms.hasLetters;
    live.value = false;
    if (!this.enabled || this.returning) return;
    for (let i = 0; i < lines.length; i++) {
      const [a, b, text, voice, x, y, em, px, py, angle, hero, axis] = lines[i];
      if (t < a || t >= b) continue;
      if (!live.value) {
        this.paper.setSize(w, h);
        r.setRenderTarget(this.paper);
        r.clear();
        mask.value = this.paper.texture;
        live.value = true;
      }
      const column = portrait && this.vertical.has(i);
      const g = column ? this.vertical.get(i) : this.type[i];
      const progress = (t - a) / (b - a);
      const zoom = Math.min(w / 1920, h / 1080);
      let scale = em * zoom,
        bx = w * x,
        by = h * y,
        ax = px * w,
        ay = py * h;
      if (portrait) {
        // The camera roll places the copper shell above the fan.
        const layouts = [
          [0.48, 0.537],
          [0.48, 0.43],
          [0.297, 0.364],
          [0.119, 0.438],
          [0.53, 0.423],
          [0.3, 0.555],
          [0.595, 0.446],
          [0.838, 0.3],
          [0.484, 0.916],
          [0.129, 0.463],
          [0.49, 0.54],
          [0.48, 0.45],
          [0.53, 0.543],
        ];
        bx = w * layouts[i][0];
        by = h * layouts[i][1];
        ax = w * (1 - py);
        ay = h * px;
        scale = column ? w * 0.113 : Math.min(w * (axis ? 0.13 : 0.82 / g.ems), (em * w) / 760);
      }
      u.size.value.copy(size);
      u.box.value.set(bx, by, scale, ((column ? 0 : angle) * Math.PI) / 180);
      u.tick.value.set(t - a, b - t, t);
      u.pin.value.set(ax, ay);
      u.moveBy.value.set(
        (progress - 0.5) * scale * (voice === 0 ? 0.56 : -0.49),
        (-0.32 * (progress - 0.5) + 0.09 * Math.sin(t * 1.23 + i)) * scale,
      );
      const sweep = column ? null : flicks[text];
      u.flourish.value.set(sweep ? sweep[2] * (portrait ? 0.49 : 1) : 0.12, sweep ? sweep[3] : 0.06);
      u.family.value = voice;
      u.pain.value = Number(text === '疼');
      this.mesh.geometry = g;
      r.render(this.flow, this.camera);
      r.render(this.mesh, this.camera);
    }
  }
  dispose() {
    for (const obj of [
      ...this.type,
      ...this.vertical.values(),
      this.flow.geometry,
      this.ink,
      this.silk,
      this.paper,
    ])
      obj.dispose();
  }
}
