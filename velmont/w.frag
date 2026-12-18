in vec3 v,n,o;
in vec2 kind;
uniform sampler2D face;
uniform sampler2D skin;
uniform sampler2D engrave;
uniform vec3 camera;
uniform float style;
uniform float strap;
uniform float apart;
out vec4 outColor;
const float pi=3.14159265;
float sat(float v){return clamp(v,0.,1.);}
float g(float x, float w){return exp(-x*x/(w*w));}
float noise(vec2 p){vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float env(vec3 d,float r){
 float x=d.x,y=d.y,z=d.z;
 float a=atan(y,x)+.36;
 float h=y+.27*x-.11*z;
 float l=.08+.21*abs(y)+.12*sin(a*6.)+.04*sin(a*11.);
 l+=1.36*g(h-.67,.18+r)+.56*g(h+.72,.13+r);
 l+=1.3*g(x+.85+.21*y,.1+r)*smoothstep(-.8,.24,z);
 l+=.96*g(x-.68+.15*y,.1+r)*(.65+.35*z);
 l+=.65*g(h-.03,.055+r)*(1.-smoothstep(-.6,.15,z));
 l+=.66*g(x-.16-.25*y,.054+r)*smoothstep(.1,.8,abs(y));
 l+=.72*g(h+.38,.033+r)*smoothstep(.3,.96,z);
 l+=.95*g(h-.239,.07+r)*smoothstep(.4,.96,z);
 l+=.15*g(z-.91,.085);
 return max(.013,l);
}
vec3 metal(float t,bool silver){
 vec3 c=mix(vec3(.092,.04,.016),vec3(.87,.615,.302),smoothstep(.03,.81,t));
 c=mix(c,vec3(1.,.876,.657),smoothstep(.79,1.21,t));
 c=mix(c,vec3(1.,.997,.95),smoothstep(1.11,1.94,t));
 if(style==2.||style==4.)c=mix(c,vec3(c.r,c.g*.79,c.b*.85),1.-smoothstep(.89,1.86,t));
 return silver||style==1.||style==3.||style==5.?vec3(1.,1.018,1.04)*(.044+.915*smoothstep(-.04,1.38,t)):c;
}
void main(){
 int m=int(kind.x+.5);
 vec3 N=normalize(n),V=normalize(vec3(0.,0.,camera.z)-v);
 if(dot(V,N)<0.)N=-N;
 vec3 refl=reflect(-V,N);
 float f=1.-sat(dot(V,N));
 float b=env(refl,0.)+.12; 
 float r=length(o.xy);
 float a=atan(o.y,o.x);
 float tex=noise(floor(o.xy*1250.))-.5;
 float l=dot(N,normalize(vec3(-.6,.7,.42)));
 float ao=kind.y;
 vec3 C;
 if(m==13){
  float mark=texture(face,vec2(.5+o.x*.5,.5-o.y*.5)).r;
  float sun=pow(abs(sin(a+.52+refl.x*.52)),6.);
  float grain=tex*.033;
  vec3 paint=vec3(.055,.058,.067);
  if(style==1.){
   float dist=min(length(vec2(abs(o.x)-.449,o.y)),length(o.xy+vec2(0.,.44)));
   C=vec3(.862,.863,.854)+sun*.116+grain;
   if(dist<.20){C=vec3(.06,.069,.083)+.042*cos(dist*718.)+grain;paint=vec3(.96);}
  }else if(style==2.){
   float gq=sin(o.x*208.+sin(o.y*80.)*1.1)*sin(o.y*196.);
   C=vec3(.935,.886,.768)+.037*gq+grain+.05*sun;
   paint=vec3(.061,.084,.144);
  }else if(style==3.){
   C=vec3(.025,.16,.29)+vec3(.03,.13,.18)*sun+.046*cos(o.y*139.+3.*sin(o.x*28.))+grain;
   if(r>.70)C=vec3(.017,.068,.136)+.05*sun;
   paint=vec3(.94,.97,.99);
  }else if(style==4.){
   C=vec3(.042,.073,.193)+vec3(.053,.081,.235)*sun+grain;
   float mDist=length(o.xy+vec2(0.,.343));
   if(mDist<.28)C=vec3(.021,.036,.101)+grain;
   paint=metal(1.05+.22*sin(o.x*18.),false);
  }else{
   C=vec3(.068,.076,.065)+grain+.032*sun;
   paint=vec3(.96,.899,.702);
  }
  C=mix(C,paint,mark);
 }else if(m==14)C=vec3(.034,.033,.039)*(.8+b*.34);
 else if(m==15)C=vec3(.96,.168,.061)*(.87+.16*b);
 else if(m==16)C=vec3(.013,.065,.185)*(.69+.66*b);
 else if(m==17)C=style==5.?vec3(.949,.869,.645):vec3(.827,.939,.881);
 else if(m==18||m==19){
  float br=.27+.44*b+.16*sin(o.y*3.+4.*o.x)+.065*tex+.089*(noise(floor(vec2(o.x*890.,o.y*1.6)))-.5);
  br+=.16*sin(o.x*14.+o.y*3.2)+.32*g(o.x-.14*o.y-.12,.068);
  if(m==19)br=.37+.37*b+.13*tex+.24*g(o.x+.43*o.y+.43,.19);
  C=m==18?vec3(.96,.982,1.)*br:vec3(.23,.246,.25)*br;
 }else if(m==5){
  float t=atan(abs(o.y),o.z+1.54);
  float x=o.x/(.495-.076*min((t-.59)*1.6,1.));
  vec2 uv=vec2(.5+x*.489,t*.71);
  float skin1=texture(skin,uv).r;
  float dh=skin1-texture(skin,uv+vec2(.001,.001)).r;
  float spec=.37*pow(max(0.,l+.45*dh),8.)+.14*env(refl,.12)+.13*pow(f,4.);
  vec3 tone=strap==1.?vec3(.215,.081,.032):strap==2.?vec3(.021,.065,.135):vec3(.031,.029,.026);
  if(style==5.)tone=strap==0.?vec3(.233,.245,.144):strap==1.?vec3(.067,.064,.06):vec3(.424,.303,.174);
  C=(tone*(1.+l*.5)+vec3(.86,.91,1.)*spec*max(.24,skin1+dh*1.25))*smoothstep(.09,.55,skin1);
  if(style==3.)C=tone*(1.15+.22*l+.20*dh)+.062*b+.05*sin(104.*t)*step(.82,cos(x*30.+.4));
  else{
   if(style==5.)C=tone*(.86+.44*l+.13*cos(x*243.)+.13*cos(t*492.)+.4*dh)+.036*b;
   else C*=.63+.52*smoothstep(.35,.67,skin1);
   C+=vec3(.65,.55,.42)*g(abs(x)-.85,.017)*smoothstep(.08,.27,fract(t*23.))*(1.-smoothstep(.74,.87,fract(t*23.)));
  }
  // painted edge: the side walls of the strap are solid, without the grain pattern
  C=mix(C,tone*(1.05+.4*l)+.035*b,smoothstep(.95,.99,abs(x)));
  C*=.41+.59*smoothstep(-2.9,-.35,o.z);
 }else if(m==10 || m==11){
  if(m==10 && length(o.xy+vec2(0.,.423))<.213)discard;
  float h=.067+.188*pow(abs(sin(a+.52+refl.x*.52)),7.)+.016*cos(r*765.);
  vec3 tone=style==1.? vec3(.19,.56,1.):style==2.?vec3(.17,.8,.54):vec3(.8,.805,.84);
  C=tone*h*(.85+.18*tex+.16*noise(vec2(floor(a*1250.),0.)));
  C*=1.-.74*smoothstep(.735,.85,r);
  if(r<.583)C+=.019*sin(r*550.+1.42*sin(a*24.));
  if(r>.60&&r<.775)C+=.025*sin(a*360.);
  if(m==11)C=vec3(.055);
  float mark=texture(face,vec2(.5+o.x*.5,.5-o.y*.5)).r;
  C=mix(C,metal(1.16+.2*sin(o.x*20.),m==11),mark);
 }else if(m==9){
  float s=dot(V,N);
  float w=sat(.018+.022*env(refl,.08)+.096*g(o.y+.34*o.x+.18*refl.x-.53,.19)+f*f*.38+g(length(o.xy)-.85,.003)*(style==2.?0.:.33)+apart*.13);
  outColor=vec4(vec3(.52,.61,.71),w);return;
 }else if(m==2 || m==6){
  C=m==2?vec3(.18,.17,.16)*(.41+.32*b+.16*sin(115.*o.x)+.134*tex):vec3(.025,.018,.017);
 }else if(m==7)C=vec3(1.,.94,.76);
 else if(m==8)C=vec3(.59,.024,.095)*(.32+.58*b);
 else{
  if(m==1)b=.18+.69*env(refl,.057)+.08*(noise(vec2(floor(o.z*1270.),floor(a*5.)))-.5);
  if(style!=2.&&r<.835&&o.z<.12)b=b*.76+.22+tex*.086;
  if(style!=2.&&r<.83&&o.z>.128)b=b*.9+.35;
  if(style==1.||style==3.)b+=.187*cos(13.*o.x+2.2*o.y)+.2*sin(o.y*9.+5.*o.z);
  C=metal(b,m==4);
  if(m==0&&abs(o.z+.236)<.003&&r>.712&&r<.848)C*=1.-.6*texture(engrave,vec2(.5-o.x*.5,.5-o.y*.5)).r;
  if(style!=2.&&o.z<.104&&o.z>-.149&&r<.84)ao*=.89;
 }
 outColor=vec4(C*ao,1.);
}
