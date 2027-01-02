// Die Stile: Farben, Schriften, Übergänge und je ein Stück Shader. Alle teilen sich KOPF (Text, Person, Gegenstand).
const S = "#000000";
const ORANGE = ["#2b1206", "#d9791f", "#ffe0ad", "#0d0f14", "#6f665f", "#fff1e2", "#03105e", "#0a46e6", "#2f8dff"];
const GRUEN = ["#1c1003", "#9a6a17", "#ffe48f", "#07090d", "#3f4650", "#ffe9cf", "#04382e", "#17c98f", "#5cffef"];
const ROT = ["#4d3a30", "#cfa988", "#fff0dc", "#2a0410", "#d8203f", "#ffb3a6", "#0c0d4a", "#2c35c9", "#5a74ff"];
const LILA = ["#160a33", "#7a4fd6", "#f1dcff", "#0a0812", "#5c5370", "#fff0f4", "#4a2a02", "#f0a51c", "#ffe27a"];
const frei = (w) => [S, "#0a0c22", "#ffb45a", "#04041a", "#4335c4", "#e6e6ff", S, w, "#ffffff"];
const eins = (a, b, c, text = "#ffffff") => [S, a, "#ffffff", S, b, "#ffffff", S, c, text];

export const SCHRIFT = {
  anton: "400 $ Anton", archivo: "400 $ 'Archivo Black'", bodoni: "italic 500 $ 'Bodoni Moda'", vibes: "400 $ 'Great Vibes'",
  eng: "800 $ 'Inter Tight'", tech: "700 $ Oxanium", klein: "700 $ 'Inter Tight'",
};

export const KOPF = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 uv;out vec4 aus;
uniform sampler2D F,M,T,C,O;uniform vec2 gr,lv,cc,pol,spie,kipp;uniform vec4 l,r,oL,oR;uniform vec3 tv,cv;
uniform float t,ab,fort,saat,beat,neu,typ,quer,hatP,hinter,ht,oA,oF,takte,fok,rau;uniform vec2 par;uniform vec4 korr;uniform float satt;
uniform vec3 h0,h1c,h2,p0,p1,p2,w0,w1,w2;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec3 ramp(vec3 a,vec3 b,vec3 c,float x){x=clamp(x,0.,1.);return x<.5?mix(a,b,x*2.):mix(b,c,x*2.-1.);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
float norm(float v){return clamp((v-lv.x)/max(.12,lv.y-lv.x),0.,1.);}
vec3 korrig(vec3 c){c=pow(clamp(c*korr.rgb,0.,1.),vec3(korr.a));return mix(vec3(lum(c)),c,satt);}
vec3 film0(vec2 u,float lo){vec2 q=clamp(u,.002,.998);vec3 c=textureLod(F,q,lo).rgb;if(rau>.01&&lo<1.5){vec2 e=1.4/vec2(textureSize(F,0));vec3 s=c;float g=1.;for(int i=0;i<8;i++){float w=float(i)*.785;vec3 n=textureLod(F,clamp(q+vec2(cos(w),sin(w))*e*(1.+float(i&1)),.002,.998),lo).rgb;float k=exp(-dot(n-c,n-c)*240.);s+=n*k;g+=k;}c=mix(c,s/g,rau);}if(fok<.5)return c;float m=smoothstep(.25,.75,textureLod(M,q,0.).r);if(m>.99)return c;vec3 b=vec3(0.);for(int i=0;i<9;i++){float w=float(i)*2.4,r=.011*sqrt(float(i)+.5);b+=textureLod(F,clamp(u+vec2(cos(w),sin(w))*r,.002,.998),max(lo,2.4)).rgb;}return mix(b/9.,c,m);}
vec3 film(vec2 u,float lo){if(abs(par.x)+abs(par.y)>.0001)u+=par*(1.-smoothstep(.2,.8,textureLod(M,clamp(u,.002,.998),2.).r));return korrig(film0(u,lo));}
float pers(vec2 u){return smoothstep(.45,.8,textureLod(M,clamp(u,.002,.998),0.).r)*hatP;}
float persW(vec2 u,float w){float s=0.;for(int i=0;i<8;i++){float a=float(i)*.785;s+=textureLod(M,clamp(u+vec2(cos(a),sin(a))*w,.002,.998),0.).r;}return s/8.*hatP;}
vec2 mass(){return gr/min(gr.x,gr.y)*1080.;}
float punkt(vec2 px,float v,float g){float c=.7071;vec2 q=mat2(c,-c,c,c)*px/g;vec2 f=fract(q)-.5;float d=length(f)*1.42;return smoothstep(-.09,.09,v-d*.98);}
vec2 aus4(vec4 k,vec2 q,float sp){return k.xy+(q-.5)*k.zw*vec2(sp,1.);}
// Text mit Bewegungsunschärfe: v = Weg (x, y) und Größenänderung während der Belichtung
vec4 tafel(sampler2D X,vec2 u,vec3 v,vec2 c,float lo){
  if(textureLod(X,u,6.).a+textureLod(X,u+v.xy*.5,5.).a+textureLod(X,u-v.xy*.5,5.).a<.0008)return vec4(0.);
  float w=length(v.xy*gr)+abs(v.z)*length((u-c)*gr);int n=int(clamp(w/5.,1.,14.));float z=h1(uv*gr+t);vec4 s=vec4(0.);
  for(int i=0;i<n;i++){float k=n==1?0.:(float(i)+z)/float(n)-.5;vec2 q=c+(u-c)*(1.+v.z*k)+v.xy*k;vec2 e=step(vec2(0.),q)*step(q,vec2(1.));s+=textureLod(X,q,lo)*e.x*e.y;}return s/float(n);}
// Text im Raum: Fläche um zwei Achsen gekippt, mit Fluchtpunkt
vec2 raum(vec2 u){if(abs(kipp.x)+abs(kipp.y)<.001)return u;vec2 as=vec2(gr.x/gr.y,1.),p=(u-.5)*as;float cx=cos(kipp.x),sx=sin(kipp.x),cy=cos(kipp.y),sy=sin(kipp.y);vec3 X=vec3(cy,0.,sy),Y=vec3(sy*sx,cx,-cy*sx);float d=.72;vec2 a=X.xy-p*X.z/d,b=Y.xy-p*Y.z/d;float D=a.x*b.y-a.y*b.x;return vec2(p.x*b.y-p.y*b.x,a.x*p.y-a.y*p.x)/D/as*1.06+.5;}
vec4 ta,tn;vec2 tu;float a,ak,ag,sch,nah,vm=0.;
void lies(vec2 rau){tu=raum(uv);vec2 u=tu+rau;ta=tafel(T,u,tv,vec2(.5),0.);tn=tafel(C,u,cv,cc,0.);vec2 sv=-vec2(7.,12.)/mass();float lo=log2(min(gr.x,gr.y)/1080.)+4.2;
  sch=max(textureLod(T,tu+sv,lo).a,textureLod(C,tu+sv,lo).a);nah=max(textureLod(T,tu,lo+1.6).r-textureLod(T,tu,lo+1.6).g,textureLod(C,tu,lo+1.6).r-textureLod(C,tu,lo+1.6).g);
  float k1=ta.g/max(ta.a,.001),k2=tn.g/max(tn.a,.001);a=smoothstep(.12,.88,max(ta.a,tn.a));ak=smoothstep(.12,.88,max(ta.g,tn.g));ag=smoothstep(.12,.88,max(ta.a*(1.-k1),tn.a*(1.-k2)));}
// große Wörter hinter der Person, kleine davor
float grossA(float m){vm=m*hinter;return ag*(1.-vm);}
vec4 ding(vec2 u,float lo){vec2 q=(u-oL.xy)*mass();float c=cos(oL.w),d=sin(oL.w);q=mat2(c,d,-d,c)*q/(oL.z*vec2(oF,1.));vec2 e=step(abs(q),vec2(.495));q=clamp(q,-.49,.49);return textureLod(O,oR.xy+q*oR.zw,lo)*e.x*e.y;}
vec3 lege(vec3 c){if(oA<.004)return c;float s=0.;for(int i=0;i<4;i++)s+=ding(uv+vec2(-.006-.005*float(i),-.010-.007*float(i))*oL.z/900.,2.+.5*float(i)).a*.25;vec4 o=ding(uv,0.);c*=1.-.55*s*oA*(1.-o.a);return c*(1.-o.a*oA)+o.rgb*oA;}
`;
export const FUSS = `
void main(){vec3 c=stil();float b3=smoothstep(.1,.9,max(ta.b,tn.b))*(1.-vm);if(b3>.003)c=mix(c,lum(c)<.14?c+vec3(.30):c*vec3(.34,.33,.38),b3);c=lege(c);
  if(pol.x+pol.y>.003){vec2 d1=(uv-vec2(.0,.3))*vec2(1.2,1.),d2=(uv-vec2(1.,.3))*vec2(1.2,1.);float L=lum(c);c+=vec3(.02,.16,1.)*(pol.x*exp(-dot(d1,d1)*4.)+pol.y*exp(-dot(d2,d2)*4.))*(.28+.9*L);}
  aus=vec4(clamp(c,0.,1.),1.);}`;

// Hintergründe für die Freisteller: Lichter in der Unschärfe und Fenster einer Fassade
const KULISSE = `
vec3 lichter(vec2 u){vec3 s=vec3(.012,.016,.05);for(int i=0;i<4;i++){float g=3.2+float(i)*1.9;vec2 q=u*g+vec2(float(i)*7.3+saat,t*(.05+.03*float(i)));vec2 z=floor(q);
  for(int k=0;k<4;k++){vec2 n=z+vec2(k%2,k/2);float a=h1(n+float(i)*3.1),b=h1(n+9.7+float(i));vec2 p=n+vec2(a,b)*.7+.15;float rr=.16+.24*h1(n+4.4);float d=length(q-p);float f=smoothstep(rr,rr*.9,d)*(.45+.55*smoothstep(rr*.5,rr,d));
  vec3 c=mix(mix(vec3(1.,.62,.3),vec3(.5,.55,1.),step(.45,b)),vec3(.95,.3,.42),step(.8,a));s+=c*f*.20*(.4+.6*sin(t*1.3+a*20.)*.5+.3);}}return s;}
vec3 fassade(vec2 u){vec2 q=u*vec2(8.,11.)+vec2(0.,t*.5);vec2 z=floor(q),f=fract(q);float w=smoothstep(.08,.13,f.x)*smoothstep(.92,.87,f.x)*smoothstep(.16,.2,f.y)*smoothstep(.9,.86,f.y),n=h1(z+saat);
  vec3 c=mix(vec3(.02,.03,.11),vec3(.05,.07,.22),w*(.4+.6*h1(z+3.)));c+=w*step(.8,n)*mix(vec3(1.,.72,.34),vec3(.9,.92,1.),h1(z+5.))*(.35+.5*vn(q*3.));c*=.85+.15*sin(u.x*220.);return c;}
`;

export const STILE = [
  {
    id: "doppel", name: "Doppelbild", kurz: "Geteiltes Bild, Farbe wechselt je Satz, Kamera fährt von Wort zu Wort",
    modus: "satz", reise: 1, gross: "gross", sg: SCHRIFT.anton, sk: SCHRIFT.archivo, ein: ["mosaik", "wisch", "blitz", "mosaik", "wischl"],
    pal: [ORANGE, ROT, GRUEN, LILA], freiPal: [frei("#ffc51f"), frei("#1f9bff"), frei("#ff3d4f")], geteilt: true, rau: 1,
    frag: KULISSE + `
vec3 stil(){
  vec2 w=uv*mass();float s9=floor(t*9.);lies((vec2(vn(w/9.+s9*7.)-.5,vn(w/8.+s9*13.+40.)-.5)*5.+vec2(vn(w/2.6)-.5,vn(w/2.6+90.)-.5)*2.)/mass());vec3 c;float L;
  if(typ<.5){
    float s=quer>.5?step(.5,uv.x):step(.5,uv.y);vec2 q=quer>.5?vec2(fract(uv.x*2.),uv.y):vec2(uv.x,fract(uv.y*2.));vec4 k=s<.5?l:r;vec2 f=aus4(k,q,s<.5?spie.x:spie.y);
    float m=pers(f);L=norm(lum(film(f,0.)));float wand=.82+.3*vn(f*vec2(2.2,1.6)+t*.35);
    c=mix(ramp(h0,h1c,h2,pow(L,.9)*wand),ramp(p0,p1,p2,pow(L,.95)),m);
    float h=mod(takte,2.)<1.?(1.-s)*ht:s*ht;if(h>0.){float pt=punkt(w,smoothstep(.1,.85,L)*1.05,11.);c=mix(c,c*(.25+1.1*pt),smoothstep(0.,.45,h));c=mix(c,vec3(pt)*vec3(1.,.99,.97),smoothstep(.45,1.,h));L=mix(L,pt,h*.75);}
    c*=1.-.5*sch*(1.-a);vec3 sg=ramp(w0,w1,w2,1.06-L*1.02),kg=mix(w2,vec3(1.),.3);
    c=mix(c,sg,grossA(m));c=mix(c,kg,ak);c=mix(c,vec3(1.,.99,.96),smoothstep(.12,.88,tn.a)*neu*.75*(1.-vm));
  }else{
    vec2 k=(uv-.5)*mass()/1080.;c=typ<1.5?lichter(k):fassade(k);c*=1.-.3*length(uv-.5);c*=1.-.45*sch*(1.-a);
    vec2 f=aus4(l,uv,1.);float m=pers(f);L=norm(lum(film(f,0.)));
    c=mix(c,w1*(.9+.2*vn(w/vec2(60.,260.)+t)),ag);c*=1.-.45*persW(f+vec2(.015,-.01),.02)*(1.-m);
    vm=m;c=mix(c,ramp(p0,p1,p2,L),m);float an=smoothstep(.12,.88,tn.a)*step(.05,neu);c=mix(c,mix(w1,vec3(1.),neu*.7),an*ag);c=mix(c,w2,ak);
  }
  return c;}`,
  },
  {
    id: "nacht", name: "Nachtblau", kurz: "Kaltes Nachtlicht, leuchtender Titel hinter der Person, Lichtstreifen",
    tief: 1, modus: "titel", gross: "gross", sg: SCHRIFT.anton, sk: SCHRIFT.klein, ein: ["streif", "blitz", "zoom", "streif"],
    pal: [eins("#1b3b8f", "#dbe7ff", "#ffffff"), eins("#4a2a8c", "#eadfff", "#ffffff"), eins("#8c1626", "#ffdede", "#ff4a4a")],
    frag: `
vec3 stil(){lies(vec2(0.));vec2 f=aus4(l,uv,1.);float m=pers(f);vec3 b=film(f,0.);float L=norm(lum(b));
  float k=smoothstep(.02,.95,L);vec3 g=mix(vec3(k),b/max(.25,lv.y),.22);vec3 c=g*mix(vec3(.55,.72,1.15),vec3(.95,.98,1.04),k)+h1c*.05;
  c*=mix(hatP>.5?.5:.72,1.1,m);float rand=m*(1.-persW(f+vec2(.006,-.006),.016));c+=mix(h1c,vec3(.7,.84,1.),.6)*rand*(.35+.9*beat);
  c+=h1c*nah*.9*(1.-m*hinter*.85)*(.75+.5*beat);vec3 tx=w1*(.88+.12*vn(uv*mass()/90.+t));
  c=mix(c,tx,grossA(m));c*=1.-.5*sch*(1.-a)*step(.55,uv.y);c=mix(c,vec3(1.),ak);
  float st=exp(-ab*7.)*step(.001,saat);if(st>.01){float y=uv.y*26.+floor(t*40.)*3.7;float z=pow(vn(vec2(y,t*3.)),5.);c+=vec3(.55,.75,1.)*z*st*2.2*vn(vec2(uv.x*3.-t*18.,y));}
  return c;}`,
  },
  {
    id: "signal", name: "Signal", kurz: "Grelle Fläche, schwarze Silhouette, leuchtende Kontur, ein Wort pro Schlag",
    tief: 1, modus: "wort", gross: "klein", sg: SCHRIFT.eng, sk: SCHRIFT.eng, ein: ["hart", "blitz", "hart", "zoom"], typen: [0, 1],
    pal: [eins("#ff3d12", "#ff3d12", "#ff3d12"), eins("#ff3d12", "#ff3d12", "#ff3d12"), eins("#1f4dff", "#1f4dff", "#1f4dff"), eins("#ffc400", "#ffc400", "#ffc400")],
    frag: `
vec3 stil(){lies(vec2(0.));vec2 f=aus4(l,uv,1.);float m=pers(f),L=norm(lum(film(f,0.)));vec3 q=w1;vec3 c;vec2 w=uv*mass();
  if(hatP<.5){float p=punkt(w,smoothstep(.12,.85,L)*1.05,13.);c=typ<.5?mix(vec3(.02),q,p):mix(vec3(.01),q*.9,smoothstep(.3,.75,L));c*=1.-.6*sch*(1.-a);return mix(c,typ<.5?vec3(1.):vec3(1.),a);}
  if(typ<.5){c=q*(1.04-.35*dot(uv-.5,uv-.5)*2.)*(1.+.08*beat);c=mix(c,vec3(.015),grossA(m));vec3 p=mix(vec3(.008),vec3(.42),pow(L,1.5));p+=q*.25*m*(1.-persW(f,.012));c=mix(c,p,m);}
  else{c=vec3(.006);float e=persW(f,.010);float ko=smoothstep(.08,.3,e)*(1.-m);c=mix(c,q*(.95+.5*beat),grossA(max(m,ko)));c=mix(c,q*(1.+.4*beat),ko);c+=q*persW(f,.05)*(1.-m)*.16;c=mix(c,vec3(.004)+vec3(.20)*pow(L,1.7),m);}
  return c;}`,
  },
  {
    id: "glas", name: "Glas", kurz: "Kaltes Blau gegen warmes Orange, Wörter brechen das Bild wie Glas",
    modus: "wort", gross: "klein", sg: SCHRIFT.eng, sk: SCHRIFT.eng, ein: ["wisch", "blitz", "zoom", "wischl"], typen: [0, 1, 0], vorne: true,
    pal: [[...["#020826", "#1236c9", "#9fc2ff"], ...["#160400", "#e05a12", "#ffe0b0"], ...["#0a2bd0", "#bcd2ff", "#ffffff"]], [...["#1a0206", "#c41420", "#ffb0a0"], ...["#050508", "#5b5f7a", "#f2f4ff"], ...["#3a6bff", "#c9dcff", "#ffffff"]], [...["#1a0a00", "#e8862a", "#ffe6bd"], ...["#020826", "#2a46d8", "#cfe0ff"], ...["#ff7a1a", "#ffd9b0", "#ffffff"]]],
    frag: `
vec3 duo(vec2 f,float h){float m=pers(f),L=norm(lum(film(f,0.)));return mix(ramp(h0,h1c,h2,L*.85+.04+h),ramp(p0,p1,p2,L*1.02+h),m);}
vec3 stil(){lies(vec2(0.));vec2 f=aus4(l,uv,1.);vec2 g=f;if(typ>.5){float n=quer>.5?16.:10.;float x=fract(uv.x*n)-.5;g.x+=x*.055*(1.-pers(f));}
  vec3 c=duo(g,0.);if(typ>.5)c*=1.-.25*(1.-pers(f))*smoothstep(.3,.5,abs(fract(uv.x*(quer>.5?16.:10.))-.5));c*=1.-.5*sch*(1.-a);
  if(a>.002||nah>.002){vec2 d=vec2(5.)/mass();float lo=log2(min(gr.x,gr.y)/1080.)+3.2;
    #define A(o) max(textureLod(T,tu+o,lo).a,textureLod(C,tu+o,lo).a)
    vec2 n=vec2(A(vec2(d.x,0.))-A(vec2(-d.x,0.)),A(vec2(0.,d.y))-A(vec2(0.,-d.y)));float kante=clamp(length(n)*2.6,0.,1.);
    vec3 i=duo(f-n*.10+vec2(.04,-.02),.10);i=mix(i,ramp(w0,w1,w2,.35+.75*lum(i)+.25*(1.-uv.y)),.72);i+=vec3(1.)*pow(kante,2.)*max(0.,dot(normalize(n+1e-5),normalize(vec2(-.6,-.8))))*.9;i-=.22*kante*max(0.,dot(normalize(n+1e-5),normalize(vec2(.6,.8))));
    float ga=max(ak,grossA(pers(f)));c=mix(c,i,ga);c=mix(c,vec3(1.),smoothstep(.12,.88,tn.a)*neu*.6*(1.-vm));}
  return c;}`,
  },
  {
    id: "vektor", name: "Vektor", kurz: "Gezeichneter Look in Weiß, Lila und Pink mit Punkten, Streifen und Sternen",
    modus: "satz", reise: .55, gross: "gross", sg: SCHRIFT.tech, sk: SCHRIFT.tech, ein: ["wisch", "hart", "zoom", "wischl"], typen: [0, 1, 2],
    pal: [["#ffffff", "#e9defc", "#7b5bff", "#1a0730", "#c318d6", "#ffe6ff", S, "#2a1466", "#2a1466"], ["#ffffff", "#ffe0f6", "#f02bc0", "#14061f", "#6a2cff", "#f0e6ff", S, "#4a0f6b", "#4a0f6b"], ["#ffffff", "#dfe8ff", "#2b49ff", "#050a2b", "#3a5cff", "#eef3ff", S, "#0b1a5c", "#0b1a5c"]],
    frag: `
float stern(vec2 p,float r){float w=atan(p.y,p.x)+t*.5,k=.628;w=abs(mod(w,2.*k)-k);float d=length(p);vec2 q=vec2(cos(w),sin(w))*d;return smoothstep(.012,-.012,q.x*.62+q.y*.95-r*.62)*step(d,r*1.6);}
vec3 stil(){lies(vec2(0.));vec2 f=aus4(l,uv,1.);vec2 w=uv*mass(),p=(uv-.5)*mass()/1080.;float m=pers(f),L=norm(lum(film(f,1.)));
  vec3 c=h0;float pt=punkt(w+t*14.,smoothstep(1.1,.0,length(p-vec2(-.3,-.2)))*.62,26.);c=mix(c,h1c,pt);
  if(typ<.5){vec2 q=p-vec2(.16,.1);float x=q.x*.92+q.y*.28;float b=step(0.,x)*step(x,.52)*step(-.55,q.y)*step(q.y,.6+.1*sin(t*2.));float i=floor(x/.13);c=mix(c,mix(h2,h1c,mod(i,2.)*.75),b*smoothstep(0.,.25,ab-.05*i));}
  else if(typ<1.5){float an=atan(p.y+.1,p.x);float s=step(.5,fract(an/6.2832*14.+t*.05));c=mix(c,mix(h0,h2,.35),s*smoothstep(.1,.5,length(p))*.9);}
  else{float y=p.y+.12*sin(p.x*4.+t*2.)+.05;c=mix(c,h2,smoothstep(.11,.10,abs(y)));c=mix(c,p1,smoothstep(.05,.045,abs(y-.19)));}
  for(int i=0;i<5;i++){float fi=float(i);vec2 o=vec2(h1(vec2(fi,saat+1.))-.5,h1(vec2(fi+3.,saat))-.5)*mass()/1080.*.95;float r=(.035+.05*h1(vec2(fi,saat+7.)))*(1.+.35*beat);float s=stern(p-o,r);c=mix(c,i%2==0?p1:h2,s);}
  float st=floor(L*3.99);vec3 pc=st<1.?p0:st<2.?mix(p0,p1,.55):st<3.?p1:p2;
  if(hatP<.5){float wp=L*1.02;c=mix(c,wp<.28?p0:wp<.5?p1:wp<.72?h2:c,1.);}else{float ko=smoothstep(.1,.3,persW(f,.013));c=mix(c,vec3(1.),ko);c=mix(c,pc,m);}
  float um=smoothstep(.02,.35,textureLod(T,tu,log2(min(gr.x,gr.y)/1080.)+3.4).a+textureLod(C,tu,log2(min(gr.x,gr.y)/1080.)+3.4).a);float vg=max(ak,grossA(m));c=mix(c,vec3(1.),um*(1.-vm));c=mix(c,w1,vg);c=mix(c,p1,smoothstep(.12,.88,tn.a)*neu*(1.-vm));
  return c;}`,
  },
  {
    id: "kino", name: "Kino", kurz: "Warmer Film-Look mit Körnung, Kinobalken und edler Schrift",
    modus: "satz", reise: 0, unten: 1, gross: "gross", sg: SCHRIFT.anton, sk: SCHRIFT.bodoni, ein: ["zoom", "blitz", "hart", "streif"], balken: true,
    pal: [eins("#c8762a", "#ffe9c9", "#ffffff"), eins("#2f7f86", "#e6f6f2", "#ffffff")],
    frag: `
vec3 stil(){lies(vec2(0.));vec2 f=aus4(l,uv,1.);vec3 b=film(f,0.);float L=norm(lum(b)),m=pers(f);vec3 g=(b-lv.x*.8)/max(.2,lv.y-lv.x*.8);float k=lum(g);g=mix(vec3(k),g,.82);
  vec3 c=pow(clamp(g,0.,1.),vec3(1.18));c=c*mix(vec3(.72,.88,.92),vec3(1.10,.99,.84),smoothstep(.1,.75,L))+h1c*.03;vec3 hof=film(f,5.);c+=pow(hof,vec3(2.5))*vec3(.55,.22,.10)*.55;c*=mix(.82,1.06,m);
  c*=1.-.6*smoothstep(.35,1.,uv.y)*.7;c*=1.-.55*sch*(1.-a);c=mix(c,w1*(.97-.1*uv.y),max(ak,grossA(m)));c+=vec3(1.,.8,.55)*nah*.12;
  if(quer>.5){float y=abs(uv.y-.5),h=.5-.085;c*=1.-smoothstep(h-.0008,h+.0008,y);}
  return c;}`,
  },
  {
    id: "clip", name: "Musikvideo", kurz: "Echte Farben, kräftiger Titel hinter der Person, kleine Untertitel",
    tief: 1, modus: "titel", gross: "gross", sg: SCHRIFT.archivo, sk: SCHRIFT.klein, ein: ["zoom", "wisch", "hart", "blitz", "wischl"],
    pal: [eins("#2a6bff", "#ffffff", "#ffffff"), eins("#ff8a2a", "#ffffff", "#ffffff")],
    frag: `
vec3 stil(){lies(vec2(0.));vec2 f=aus4(l,uv,1.);float m=pers(f);vec3 b=film(f,0.);vec3 g=clamp((b-lv.x*.7)/max(.25,lv.y-lv.x*.7),0.,1.2);float k=lum(g);g=mix(vec3(k),g,1.22);g=mix(g,g*g*(3.-2.*g),.5);
  vec3 c=g*mix(hatP>.5?.80:.95,1.05,m);c*=1.-.35*sch*(1.-a)*(1.-m);c+=vec3(1.)*nah*.16*(1.-m);c=mix(c,w1*(.9+.1*(1.-uv.y)),grossA(m)*.97);
  c*=1.-.45*sch*(1.-a)*step(.55,uv.y);c=mix(c,vec3(1.),ak);return c;}`,
  },
];
