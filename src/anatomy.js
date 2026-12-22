// Each texel is a material point. u runs root to tip, v runs around a
// pleated mantle. The two members of each pair share v but no other traits.
export const common = `
precision highp float;
precision highp int;
precision highp sampler2D;
#define TAU 6.28318530718
#define PI 3.14159265359
uniform float T;
uniform float clockTime;
uniform vec4 hit;
uniform vec4 beat;
uniform vec2 lattice;
uniform sampler2D genes;
float sq(float x){return x*x;}
float bell(float x){return exp(-x*x);}
float S(float a,float b,float v){return smoothstep(a,b,v);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec4 dna(int i){return texelFetch(genes,ivec2(0,i),0);}
float lane(int i){return (floor(float(i)*.5)+.5)*2./lattice.y;}
float signOf(int i){return i%2==0?-1.:1.;}
float relay(float v,vec4 g,float side){
  float batch=floor(v*17.);
  return 15.95+5.27*fract(batch*.61803399+.14)+.32*side+.17*g.z+.38*fract(v*17.);
}
`;
export const guide =
  common +
  `
out vec4 result;
uniform vec4 touch;
uniform vec3 impulse;
// A whorl with a hollow throat. A travelling contraction moves along
// the helical folds, with a fringe of loosely seated guard hairs.
vec3 shell(float u,float v,vec4 g,float t,float fine,float born){
 float s=TAU*v;
 float swell=sin(2.32*t-4.7*u+.35*sin(s));
 float q=sin(PI*u);
 float ribbon=s+.54*sin(3.*s+u*5.+.36*t)+.16*sin(9.*s-u*3.5);
 float pleat=cos(5.*s+.45*sin(8.*u+t)+1.7*u);
 float edge=.04*sin(13.*s+.6*t)+fine;
 float drape=.52+.19*sin(s+1.3)+.205*pleat+.09*swell+edge;
 float lead=.29*sin(s+1.8)+.1*sin(3.*s-1.)+.035*(g.r-.5);
 float a=-.51+u*(TAU*.94+lead)-.7*smoothstep(.65,1.,u)+
         .22*sin(3.*u+t*.72)+.26*sin(t*.61)+born*.32*sin(2.*s+4.*u);
 float b=ribbon+3.45*u+.56*sin(5.*u-t*.81);
 float r=.66+.4*sin(u*PI)+.14*cos(2.*a+t*.56);
 float fat=(.115+.565*q+.22*S(.64,1.,u))*drape;
 r+=fat*cos(b)+.055*swell+.13*sin(a*3.+s*.0+.65*t)*q;
 r+=born*(.18*sin(a*4.-.65*t)+.21*sin(s*2.+3.*u));
 vec3 p=vec3(cos(a)*r*.93,sin(a)*r, fat*sin(b)*1.14+.21*cos(a*2.+.35*t));
 p.xy+=vec2(-.90+.35*sin(3.*s),-.75+.45*sin(s+2.))*pow(1.-u,4.);
 p.z+=.42*pow(1.-u,3.)*cos(s+t)+.13*sin(6.*u+2.*s+t)*born;
 p.xy=turn(-.32+.12*sin(t*.64)+born*1.4)*p.xy;
 p.xz=turn(.44*sin(.68*t)+.23+born*.42)*p.xz;
 return p;
}
// A fan of recurved gills. The ribs move from the root outwards in
// sequence. Different wave velocity and articulation from the whorl.
vec3 gill(float u,float v,vec4 g,float t,float fine,float born){
 float s=TAU*v;
 float phi=s+.38*sin(4.*s+.57*sin(t*.62))+.10*sin(11.*s);
 float wave=sin(5.*u-.96*t+1.6*sin(s));
 float flute=.15*cos(8.*s+2.8*u+.6*sin(2.*u-t))+.06*sin(15.*s+3.*u);
 float pleat=phi+.72*sin(2.5*u-t*.7)+.43*u+born*(u*3.2-.7);
 float span=pow(max(.00001,sin(PI*pow(max(.00001,u),.84))),.83);
 float spread=span*.94*(.91+flute*1.4+fine+.11*wave+.12*cos(s+1.));
 float longi=sin(PI*(u-.5))*.90;
 float curl=pow(u,3.)*(.43+.31*sin(s+1.2)+.29*cos(4.*s+.36*t));
 float x=spread*cos(pleat)+.33*sin(4.7*u+t*.63)-curl+.25;
 float y=longi+.30*sin(2.*s)*span+.22*cos(s-.2)*u+flute*u-.26*curl;
 float z=spread*sin(pleat)*(.62+.12*wave)+.27*sin(u*5.+t*.76)+.32*u*cos(phi);
 vec3 p=vec3(x,y,z);
 p.xy+=vec2(.42+.42*cos(s+.4*t),-.45+.3*sin(3.*s+t*.36))*pow(1.-u,4.);
 p.xy+=vec2(-.6-.19*sin(s),-.64+.65*sin(s+.7))*pow(u,6.);
 p.xy=turn(.63+.16*sin(t*.79)-born*1.18)*p.xy;
 p.yz=turn(.24*sin(.6*t)-.18)*p.yz;
 p.xz=turn(.38*sin(t*.41)-.26+born*.23)*p.xz;
 return p;
}
vec3 anatomy(float side,float u,float v,vec4 g,float fine){
 float t=T-.15*(1.-u)*g.z, born=beat.w;
 // Stagger the span of each thread. Cut edges break into wisps
 // rather than terminating all rows at a common boundary.
 float phase=v*TAU;
 float baseU=u;
 u+=pow(1.-u,3.)*(.031+.021*sin(phase*5.)+.038*(g.z-.5)-.052*pow(g.w,11.));
 u-=pow(baseU,4.)*(.027+.013*cos(phase*6.)+.024*(g.w-.5));
 u=clamp(u,.0001,.9999);
 float wait=sin(t*.93+side*1.4);
 vec3 p;
 if(side<0.) p=shell(u,v,g,t,fine,born);
 else p=gill(u,v,g,t,fine,born);
 p.xy=turn(side*(beat.y*.52-.14*wait))*p.xy;
 p.y*=1.+.15*beat.y;
 p.x*=1.-.19*beat.y;
 p*=.86;
 p.x+=.14*born;
 p.x+=side*beat.x;
 p.y+=side*(.17*sin(t*.86)+.14*cos(t*.39)+.24*beat.y)+.09*sin(t+side);
 p.z+=.35*side*cos(.68*t+.3)+.07*sin(t);
 return p;
}
// Each family slips through the other. Extremities advance before
// the base, so both bodies briefly bear the weight of a strand.
vec3 ferry(float s,float a,float v,vec4 g,float fine){
 float x=clamp(a,0.,1.);
 float r=TAU*v;
 float ph=r+3.8*x+.8*sin(5.*x+T)+2.*sin(3.*r);
 float amp=.34+.21*cos(4.*r)+fine+.085*sin(T+3.*r);
 vec3 p=vec3(s*beat.x*(1.-2.*x),amp*cos(ph),amp*sin(ph));
 p.yz+=s*vec2(.52*sin(x*5.7+T*.82),.49*cos(x*6.2+T*.82));
 p.y+=.13*sin(PI*x+T*.82);
 return p;
}
// A folded torus knot. Alternating source rows weave separate layers
// across the same centreline. Its three windows open as tension falls.
vec3 unionForm(float u,float v,float side,vec4 g,float fine){
 float s=TAU*v,t=T-29.;
 float a=TAU*u + side*.025+.045*sin(s)+.026*g.z+.11*t;
 float c=cos(3.*a+.25*sin(.8*t));
 float r=1.15+.63*c+.08*sin(a+t*.61);
 float b=s+.53*sin(4.*s+a)+4.*a-t*.51+side*.68;
 float flap=.224+.096*sin(6.*s+3.*a+t*.82)+.09*cos(3.*a-.84*t)+fine;
 r+=flap*cos(b)+.08*sin(6.*a+t+side*.7);
 float ang=2.*a+.15*sin(3.*a)+.2*sin(t*.5);
 vec3 p=vec3(r*cos(ang),r*sin(ang),.58*sin(3.*a)+.12*sin(a+t*.9)+flap*sin(b));
 p.z+=.115*side*cos(a*3.+.51*t)+.18*cos(2.*s+a+t)*sin(3.*a);
 // A counter-wound veil lifts from the folds only at the crest.
 float lace=S(.82,1.,g.y)*(.5+.5*cos(3.*a-t*1.1));
 p.xy+=lace*(.26+.23*cos(5.*a+s))*vec2(cos(ang+.24),sin(ang+.24));
 p.z+=lace*.36*sin(5.*a+.53*t+s);
 float shuttle=S(.917,.992,g.x);
 float loop=ang+.33*sin(3.*a+.72*t);
 float outR=1.425+.46*cos(3.*a+side*.94+.48*t)+.078*sin(s*3.+T)+fine;
 vec3 filament=vec3(outR*cos(loop),outR*sin(loop),.61*sin(3.*a+side*.94+.48*t)+.14*sin(s+2.*a));
 p=mix(p,filament,shuttle*(.82+.18*cos(2.*a+t)));
 // High, translucent sails detach radially while remaining stitched at
 // three shared seams. The lighter guard hairs trace a larger counter-loop.
 float blossom=S(28.,30.7,T)*(1.-S(33.4,35.35,T));
 float seam=pow(abs(sin(1.5*a+.16*sin(.8*t))),1.42);
 float lift=blossom*seam;
 float wing=S(.875,.991,g.y);
 float halo=S(.979,1.,g.w)*blossom;
 float rad=1.46+.77*seam+.18*cos(4.*s+2.*a+.7*t)+fine;
 vec3 plume=vec3(rad*cos(ang+.45*seam*side),rad*sin(ang+.45*seam*side),
    .82*cos(3.*a+t*.45)+.34*sin(4.*s+2.*a));
 p=mix(p,plume,wing*lift);
 p.xy+=blossom*.17*normalize(p.xy+vec2(.00001));
 vec2 loopXY=vec2(cos(a+.46*t*side),sin(a+.46*t*side));
 vec3 outer=vec3(loopXY*(1.85+.33*sin(a*3.+side*t*.5)+.14*cos(4.*s-.64*t)),
     .83*sin(a*2.-s+.51*t));
 outer.yz=turn(side*.27+.63*sin(.67*t))*outer.yz;
 p=mix(p,outer,halo);
 p.xy=turn(.41+.12*t)*p.xy;
 p.yz=turn(.27+.34*sin(.61*t))*p.yz;
 p.xz=turn(.27*sin(.89*t)-.23)*p.xz;
 return p;
}
// A few fibres keep their free ends. They are the first to risk
// contact and the last to release it. Tips form a loose double helix.
vec3 reach(vec3 p,float u,float v,float side,vec4 g,float spread){
 float h=g.x/.058, d=g.z;
 float offer=(1.-S(.45+.76*h,2.84+.48*h,T))*(.981+.019*sin(T*4.+g.y));
 offer+=S(4.+1.9*h+.18*side,6.9+1.2*h,T)*(1.-S(8.78+.11*d,9.72+.25*d,T));
 offer+=S(11.45+1.5*h-.42*side,14.83+.87*h,T)*(1.-S(17.55,20.2,T));
 offer+=S(37.,39.45,T)*(1.-S(39.85+.35*d,42.1+.28*d,T))*(1.-S(.02,.42,h));
 float a=clamp((u-.23)/.77,0.,1.);
 float tension=sin(PI*a);
 float braid=side*PI*.5+12.*a-1.4*T-3.03;
 float b=TAU*v+.46*sin(5.*TAU*v);
 float wide=.148*tension+.017+.026*h;
 vec3 q=vec3(side*(beat.x*(1.-a)-.29*a+.22*h*h+.064*(g.w-.5)),0.,0.);
 q.yz+=vec2(cos(braid),sin(braid))*(.043+.12*tension+.03*sin(T));
 q.yz+=wide*vec2(cos(b+4.*a),sin(b+4.*a))*(.32+1.14*h+spread);
 q.y+=side*(.294*sin(4.2*a+T*1.25)+.1)*tension+.032*sin(b+T)*a;
 q.z+=.24*cos(T+side)*tension;
 q.x+=side*.095*sin(T*2.4+3.*v)*a;
 float k=S(.25,.61,u)*clamp(offer,0.,1.);
 // For an instant the bridge is pulled straight. A wave travels back
 // from the strained contact just before it releases.
 float taut=S(9.35,11.37,clockTime)*(1.-S(11.68,12.82,clockTime));
 q.yz=mix(q.yz,q.yz*.16+vec2(.016*sin(b+T),.02*cos(b)),taut);
 q.y+=taut*.067*sin(25.*a-14.*clockTime)*sin(PI*a);
 return mix(p,q,k);
}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);
 int i=c.y;
 float u=float(c.x)/(lattice.x-1.),v=lane(i),side=signOf(i);
 vec4 g=dna(i);
 float fly=pow(g.y,13.);
 float fine=(g.z-.5)*(.042+.34*fly)+.017*sin(g.w*31.+T);
 float passage=(T-relay(v,g,side))/2.86-.61*(1.-u);
 float give=1.-step(.754,g.x);
 float dist=S(0.,1.,passage)*give;
 vec3 p=anatomy(side,u,v,g,fine);
 if(T>15. && give>0.){
    vec3 b=anatomy(-side,u,v,g,fine);
    vec3 track=ferry(side,passage,v,g,fine);
    p=mix(p,mix(mix(p,track,S(0.,.36,passage)),b,S(.64,1.,passage)),give);
 }
 if(beat.z>0.) {
    float k=clamp(beat.z+sin(PI*beat.z)*(.17*sin(v*TAU+.9*u)+.22*(u-.5)),0.,1.);
    p=mix(p,unionForm(u,v,side,g,fine),k);
 }
 if(g.x<.058) p=reach(p,u,v,side*(1.-2.*dist),g,fly);
 // The first reply comes from the right. After separation both
 // rhythms are felt on the left, irrespective of the fibre's origin.
 float house=side*(1.-2.*dist);
 if(hit.w>.0001 && ((hit.y==1. && house>0.) || (hit.y!=1. && house<0.))){
   vec3 radial=p-vec3(house*beat.x,0.,0.);
   float scale=hit.w*sin(clamp(hit.x*15.,0.,PI))*(hit.y==3.?.167:.118);
   p+=scale*radial*(.8+.2*cos(v*TAU));
 }
 // Crimp stays in material coordinates, including during transfer.
 float a=TAU*(g.z*2.+u*(3.5+2.2*g.y))+.63*T;
 p+=(.0035+fly*.019)*vec3(sin(a),cos(a*.87+g.w),cos(.71*a));
 p+=(.0012+.0015*g.y)*vec3(cos(2.2*a+T),sin(a*2.7+.7*T),sin(2.6*a));
 vec3 delta=p-touch.xyz;
 float strength=touch.w*exp(-dot(delta,delta)*1.92);
 p+=strength*(impulse+.36*delta+.09*vec3(-delta.y,delta.x,0));
 result=vec4(p,dist);
}`;
