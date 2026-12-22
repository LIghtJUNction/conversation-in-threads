import { common } from './anatomy.js';
// The light-space pass accumulates opacity and the first two moments of
// each column of hair. It remains continuous as many fine layers cross.
const basis = `
const vec3 L=vec3(-.42580,.77364,.46924);
const vec3 H=vec3(.74058,0.,.6720);
const vec3 V=vec3(.5199,.6336,-.5729);
vec3 lightPoint(vec3 p){return vec3(dot(H,p),dot(V,p),dot(L,p));}
`;
const curves =
  common +
  basis +
  `
uniform sampler2D now;
in vec2 strip;
vec4 readAt(int i){return texelFetch(now,ivec2(i,gl_InstanceID),0);}
float diameter(float u,vec4 g){
 float strand=.00122+.0023*pow(g.w,2.);
 if(g.x<.058) strand*=1.05;
 if(g.y>.91)strand*=.64;
 return strand*(.11+.89*S(0.,.125,u)*(1.-S(.923,1.,u)));
}
`;
export const shadowVS =
  curves +
  `
uniform float lightSize;
out vec2 depthWeight;
void main(){
 int i=int(strip.x);
 vec4 g=dna(gl_InstanceID);
 float u=strip.x/(lattice.x-1.);
 vec3 p=lightPoint(readAt(i).xyz);
 vec3 a=lightPoint(readAt(max(i-1,0)).xyz);
 vec3 b=lightPoint(readAt(min(i+1,int(lattice.x)-1)).xyz);
 vec2 side=normalize(vec2(b.y-a.y,a.x-b.x)+vec2(.0000001));
 float d=diameter(u,g);
 float width=max(10./lightSize,d);
 gl_Position=vec4((p.xy+side*strip.y*.5*width)/4.,0.,1.);
 depthWeight=vec2(p.z,d/width);
}`;
export const shadowFS = `precision highp float;
in vec2 depthWeight;out vec4 colour;
void main(){float d=depthWeight.x;colour=vec4(1.,d,d*d,1.)*depthWeight.y;}`;
export const silkVS =
  curves +
  `
uniform mat4 viewMatrix,projectionMatrix;
uniform vec3 cameraPosition;
uniform vec2 resolution;
uniform float focal;
uniform float widthScale;
out vec3 point,tangent;
centroid out vec4 local;
flat out vec4 trait;
flat out float parent;
flat out float sector;
void main(){
 int i=int(strip.x),j=gl_InstanceID;
 vec4 p=readAt(i);
 vec3 a=readAt(max(i-1,0)).xyz;
 vec3 b=readAt(min(i+1,int(lattice.x)-1)).xyz;
 float u=strip.x/(lattice.x-1.);
 vec4 g=dna(j);
 point=p.xyz;
 tangent=normalize(b-a+vec3(1.e-8));
 vec3 t=mat3(viewMatrix)*tangent;
 vec4 q=viewMatrix*vec4(point,1.);
 vec4 ndc=projectionMatrix*q;
 vec2 r=t.xy-t.z*q.xy/q.z;
 vec2 flank=normalize(vec2(r.y,-r.x)+vec2(1.e-7));
 float d=diameter(u,g)*focal*widthScale/max(.001,-q.z);
 float pixels=max(.64,d);
 ndc.xy+=ndc.w*strip.y*flank*pixels/resolution;
 gl_Position=ndc;
 local=vec4(strip.y,u,-q.z,p.w);
 parent=signOf(j);
 sector=lane(j);
 trait=g;
}`;
export const silkFS =
  common +
  basis +
  `
uniform vec3 cameraPosition;
uniform sampler2D shade;
uniform float plane,aperture;
in vec3 point,tangent;
centroid in vec4 local;
flat in vec4 trait;
flat in float parent,sector;
out vec4 colour;
float visibility(vec3 p){
 vec3 lc=lightPoint(p);
 vec2 xy=lc.xy*.125+.5;
 vec3 m=texture(shade,xy).xyz;
 float total=max(m.x,.0001),mean=m.y/total;
 float sigma=sqrt(max(.003,m.z/total-mean*mean));
 float z=(lc.z-mean+.012)/sigma;
 float ahead=.5-.5*z*inversesqrt(.75+z*z);
 return exp2(-.77*max(0.,ahead*total-.28));
}
float streak(vec3 axis,vec3 eye,vec3 light,float width,float shift){
 vec3 h=normalize(eye+light);
 float x=dot(axis,h)+shift;
 return exp2(-width*x*x);
}
void main(){
 vec4 g=trait;
 float u=local.y,x=clamp(local.x,-.99,.99);
 vec3 E=normalize(cameraPosition-point),D=normalize(tangent);
 vec3 B=normalize(cross(D,E));
 vec3 N=normalize(cross(B,D)*sqrt(max(0.,1.-x*x))+B*x);
 float psi=sector*TAU;
 float warm=parent<0.?1.:0.;
 float bleach=.014*local.w+.021*beat.z+.009*beat.w;
 warm=mix(warm,1.-warm,bleach);
 float striation=.5+.5*cos(5.*psi+2.8*u+1.5*sin(2.*psi)+.56*sin(.73*T));
 float pearl=clamp(.07+.47*striation+.28*g.w+.18*cos(11.*psi-u*6.)+.14*sin(4.*u),0.,1.);
 float vein=S(.902,.974,g.z);
 vec3 amber=mix(vec3(.205,.004,.014),vec3(1.12,.152,.028),pearl);
 amber=mix(amber,vec3(1.32,.73,.36),S(.59,1.,pearl)*.94);
 vec3 opal=mix(vec3(.003,.013,.091),vec3(.006,.358,.422),pearl);
 opal=mix(opal,vec3(.51,.91,.93),S(.56,1.,pearl));
 vec3 base=mix(opal,amber,warm);
 vec3 silver=mix(vec3(.60,.89,1.05),vec3(1.17,.87,.58),warm);
 base=mix(base,silver,vein*.85);
 float var=.38+.64*g.x+.17*g.y;
 float braid=cos(u*320.+g.z*41.+x*3.);
 base*=var*(.94+.06*braid);
 float shadow=visibility(point);
 vec3 kicker=normalize(vec3(.78,.1,-.63));
 float edge=abs(x);
 float ndl=max(0.,dot(L,N));
 float diffuse=sqrt(max(.0,1.-sq(dot(D,L))));
 float glow=sq(1.-max(0.,dot(E,N)));
 float glint=streak(D,E,L,224.,.036+.021*(g.x-.5));
 float lobe=streak(D,E,L,17.,-.13);
 float kick=streak(D,E,kicker,67.,.04);
 float rimLight=.52+.48*cos(psi*4.-u*6.+T*.65);
 vec3 spec=mix(silver,vec3(1.05,.98,.87),.49);
 vec3 key=base*(.17+.77*ndl+.16*lobe)*diffuse+
   spec*(1.21*glint*(.20+.80*ndl)+.055*lobe+.085*glow);
 vec3 back=base*(.07+.36*max(0.,dot(N,kicker)))+
   (.063+.34*rimLight)*kick*silver;
 vec3 result=key*shadow+back*(.094+.91*sqrt(shadow))+base*vec3(.033,.037,.049);
 result+=.026*silver*glow*(.23+.77*shadow);
 // Internal colour runs from root to free end, then into the other skin.
 float t=T-(parent>0.?.64:0.);
 float voltage=bell((t-.02-.97*(u-.72))/.103)
  +bell((t-7.26-1.26*(u-.6))/.139)
  +bell((t-14.56-1.48*(u-.55))/.132)
  +bell((t-16.06-1.21*(u-.55))/.16)+bell((t-39.5-1.1*(u-.6))/.148);
 float p=(1.-S(.036,.058,g.x))*voltage;
 p+=.72*bell((T-.13-.69*(u-.9))/.095)*(1.-S(.015,.052,g.x));
 p+=beat.z*(.205+vein)*bell((T-32.7-1.72*(u-.5))/.34);
 float travel=(T-relay(sector,g,parent))/2.86-.61*(1.-u);
 p+=.87*bell((travel-.49)/.112)*(1.-S(.64,.71,g.x))*(.17+.83*vein);
 p+=beat.z*(.16+1.28*vein)*pow(.5+.5*sin(19.*u-3.77*T+psi*.8+parent),13.);
 p+=.55*vein*bell((T-8.5+u*.9)/.15);
 p+=.4*vein*bell((T-41.+u*.92)/.19);
 vec3 light=mix(vec3(.24,1.18,1.25),vec3(1.85,.47,.093),warm);
 result+=p*(light+silver*p*.8)*(.26+.77*sqrt(shadow));
 float home=parent*(1.-2.*local.w);
 bool activeHouse=hit.y==1.?home>0.:home<0.;
 if(activeHouse && hit.w>.0001) {
    float wave=bell((u-(.17+hit.x*2.15+.067*hit.z))/.145);
    float knuckle=.085+.54*wave+.85*vein+.41*S(.82,.99,g.y);
    if(hit.y==0.) knuckle+=2.1*(1.-S(.035,.058,g.x));
    if(hit.y==3.) knuckle*=.52+1.5*bell((length(point.xy+vec2(beat.x-.14,0.))-.47-hit.x*.42)/.38);
    vec3 voice=(hit.y==0. || hit.y==2.)?vec3(2.58,.70,.118):vec3(.19,1.7,2.34);
    result+=hit.w*knuckle*(.27+.73*sqrt(shadow))*voice;
 }
 float taut=S(9.35,11.37,clockTime)*(1.-S(11.68,12.82,clockTime));
 if(g.x<.058) result+=taut*vec3(1.72,.71,.42)*(.35+1.2*bell((u-.85)/.18));
 float flash=S(28.,30.5,T)*(1.-S(33.6,35.2,T));
 result+=flash*(.08+.5*vein)*S(.875,.995,g.y)*light*(.38+.62*sq(cos(12.*u+T)));
 result*=1.-.24*edge*edge;
 float taper=.09+.91*S(0.,.072,u)*(1.-S(.94,1.,u));
 result*=mix(taper,1.,max(beat.z,1.-S(.04,.058,g.x)));

 float defocus=clamp(aperture*(local.z-plane)*plane/max(.65,local.z),-14.,14.);
 colour=vec4(max(result,vec3(0.)),defocus);
}`;
