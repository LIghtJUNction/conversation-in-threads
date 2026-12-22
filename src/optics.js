// The alpha channel of the hair pass stores positive view depth. The
// environment is lit here, so it never fills the gaps with a solid matte.
export const focusFS = `precision highp float;
uniform sampler2D source;
uniform float plane,aperture,quality;
uniform vec2 size;
in vec2 uv;out vec4 colour;
float coc(float d){return min(16.,abs(d));}
void main(){
 vec4 s=texture(source,uv);
 float r=coc(s.a);
 vec3 rgb=s.rgb;
 float weight=1.;
 float extent=max(r,quality>0.?5.:2.);
 int count=quality>0.?24:10;
 // A near sample can spill out into empty space. An in-focus edge
 // occludes the far background instead of blurring across it.
 vec2 dir=vec2(.8660254,.5);
 for(int i=0;i<24;i++){
   if(i>=count)break;
   dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
   float radius=extent*sqrt((float(i)+.35)/float(count));
   vec4 tap=texture(source,uv+dir*radius/size);
   float rr=coc(tap.a);
   float front=tap.a<0.?1.:0.;
   float w=clamp(max(r,front*rr)-radius+.72,0.,1.);
   if(abs(s.a)<.001) w*=.14;
   else if(tap.a>s.a+.03) w*=.67;
   else if(abs(tap.a)<.001) w*=.53;
   rgb+=tap.rgb*w;weight+=w;
 }
 colour=vec4(rgb/weight,1.);
}`;
export const blurFS = `precision highp float;
uniform sampler2D source;
uniform vec2 stepUV;
in vec2 uv;out vec4 colour;
void main(){
 vec3 s=texture(source,uv).rgb*.19648;
 for(int i=1;i<6;i++){
   vec2 d=stepUV*float(i);
   s+=(texture(source,uv+d).rgb+texture(source,uv-d).rgb)*exp(-.125*float(i*i))*.20;
 }
 colour=vec4(s,1.);
}`;
export const gradeFS = `precision highp float;
uniform sampler2D source,halo,haze;
uniform vec2 size;
uniform float exposure,T;
uniform sampler2D lettering;
uniform bool hasLetters;
in vec2 uv;out vec4 colour;
vec3 curve(vec3 x){
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
 vec2 q=uv-.5;
 vec2 d=.205/size;
 vec3 s=.25*(texture(source,uv+d).rgb+texture(source,uv-d).rgb+
              texture(source,uv+vec2(-d.x,d.y)).rgb+texture(source,uv+vec2(d.x,-d.y)).rgb);
 vec3 a=texture(halo,uv).rgb,b=texture(haze,uv).rgb;
 float vignette=1.-.61*dot(q,q);
 vec3 c=(s*.89+a*.069+b*.067)*exposure*vignette;
 c=pow(curve(c),vec3(.49));
 // A very low floor in display space keeps the black from clipping
 // to a flat digital zero. No image plates or grain maps.
 float pool=exp(-5.*dot(q-vec2(.1,.24),q-vec2(.1,.24)));
 vec3 floorLight=(vec3(.012,.015,.023)+pool*vec3(.011,.019,.027))*vignette;
 c+=floorLight*(1.-c);
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+floor(T*24.)*.00731));
 c+=(noise-.5)*.006;
 if(hasLetters) {
   vec4 ink=texture(lettering,uv);
   vec4 aura=vec4(0.);
   vec2 dir=vec2(1.,0.);
   for(int i=0;i<14;i++){
     dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
     aura+=texture(lettering,uv+dir*(.0004+.00037*float(i))*min(size.x,size.y)/size);
   }
   c=mix(c,c*.21,smoothstep(.04,.44,aura.a/14.));
   c=c*(1.-ink.a)+ink.rgb+.011*aura.rgb*(1.-ink.a);
 }
 colour=vec4(c,1.);
}`;
