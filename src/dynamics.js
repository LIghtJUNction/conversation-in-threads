import { common, guide } from './anatomy.js';
import * as THREE from 'three';
const integrate =
  common +
  `
uniform sampler2D goal,now,before;
uniform bool reset;
out vec4 state;
vec3 current(ivec2 at){return texelFetch(now,at,0).xyz;}
vec3 bind(ivec2 at){return texelFetch(goal,at,0).xyz;}
// Jacobi projection. Neighbour distances are taken from a moving rest
// curve, letting silk unspool without treating the ends as welded pins.
vec3 edge(vec3 p,vec3 q,ivec2 b){
 vec3 d=current(b)-p;
 float l=max(1.e-5,length(d));
 return d*clamp(1.-length(bind(b)-q)/l,-.7,.8);
}
vec3 contact(vec3 p,ivec2 b,float radius){
 vec3 d=p-current(b);
 float l=max(length(d),.00001);
 return d*max(0.,radius/l-1.);
}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);
 vec4 target=texelFetch(goal,c,0);
 if(reset){state=target;return;}
 vec3 p=current(c),q=target.xyz,vel=p-texelFetch(before,c,0).xyz;
 ivec2 lo=ivec2(max(0,c.x-1),c.y),hi=ivec2(min(c.x+1,int(lattice.x)-1),c.y);
 vec3 tension=edge(p,q,lo)+edge(p,q,hi);
 vec3 bend=(current(lo)+current(hi)-2.*p)-(bind(lo)+bind(hi)-2.*q);
 vec4 g=dna(c.y);
 float u=float(c.x)/(lattice.x-1.);
 float spring=mix(.265,.093,u*g.y);
 vec3 reject=contact(p,ivec2(c.x,c.y^1),.014);
 int n=int(lattice.y);
 for(int j=2;j<=4;j+=2){
    reject+=contact(p,ivec2(c.x,(c.y+j)%n),.008);
    reject+=contact(p,ivec2(c.x,(c.y+n-j)%n),.008);
 }
 vec3 d=.726*vel+spring*(q-p)+.159*tension+.063*bend+.147*reject;
 vec3 nextPos=p+d;
 if(any(isnan(nextPos))||any(isinf(nextPos))||any(greaterThan(abs(nextPos),vec3(8.)))) nextPos=q;
 state=vec4(nextPos,target.w);
}`;
// Full-screen passes share a single triangle and no scene camera transforms.
export const fullscreen = `precision highp float;
in vec3 position;out vec2 uv;
void main(){uv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export function material(uniforms, vertexShader, fragmentShader, extra = {}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms,
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    ...extra,
  });
}
export function target(w, h, type = THREE.FloatType, linear = false) {
  let f = linear ? THREE.LinearFilter : THREE.NearestFilter;
  return new THREE.WebGLRenderTarget(w, h, {
    type,
    format: THREE.RGBAFormat,
    magFilter: f,
    minFilter: f,
    generateMipmaps: false,
    depthBuffer: false,
    stencilBuffer: false,
  });
}
export function filmPass() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const tri = new THREE.Mesh(geo, null);
  tri.frustumCulled = false;
  const camera = new THREE.Camera();
  return function pass(renderer, mat, output) {
    tri.material = mat;
    renderer.setRenderTarget(output);
    renderer.render(tri, camera);
  };
}
function seeds(n, seed) {
  let a = new Float32Array(4 * n);
  for (let i = 0; i < a.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    a[i] = seed / 4294967296;
  }
  const map = new THREE.DataTexture(a, 1, n, THREE.RGBAFormat, THREE.FloatType);
  map.needsUpdate = true;
  return map;
}
export class Loom {
  constructor(renderer, pass, count, nodes, seed = 973) {
    if (count % 2 || count > renderer.capabilities.maxTextureSize)
      throw Error('Use an even number of fibres up to MAX_TEXTURE_SIZE.');
    this.count = count;
    this.nodes = nodes;
    this.renderer = renderer;
    this.pass = pass;
    const tex = () => target(nodes, count);
    this.goal = tex();
    this.live = tex();
    this.old = tex();
    this.tmp = tex();
    const u = (this.u = {
      lattice: { value: new THREE.Vector2(nodes, count) },
      T: { value: 0 },
      clockTime: { value: 0 },
      hit: { value: new THREE.Vector4() },
      beat: { value: new THREE.Vector4() },
      genes: { value: seeds(count, seed) },
      touch: { value: new THREE.Vector4() },
      impulse: { value: new THREE.Vector3() },
      goal: { value: this.goal.texture },
      now: { value: null },
      before: { value: null },
      reset: { value: true },
    });
    this.guide = material(u, fullscreen, guide);
    this.solve = material(u, fullscreen, integrate);
  }
  update(time, beats, reset = false) {
    const { u, renderer: r, pass } = this;
    u.T.value = time;
    u.beat.value.fromArray(beats);
    pass(r, this.guide, this.goal);
    u.reset.value = reset || !u.now.value;
    const prev = u.reset.value ? this.goal : this.old,
      cur = u.reset.value ? this.goal : this.live;
    u.now.value = cur.texture;
    u.before.value = prev.texture;
    pass(r, this.solve, this.tmp);
    if (u.reset.value) pass(r, this.solve, this.live);
    [this.old, this.live, this.tmp] = [this.live, this.tmp, this.old];
    u.now.value = this.live.texture;
  }
  dispose() {
    for (const x of [
      this.old,
      this.live,
      this.tmp,
      this.goal,
      this.u.genes.value,
      this.guide,
      this.solve,
    ])
      x.dispose();
  }
}
