/** Bildausgabe: Szene → Rauch in kleinerer Auflösung → Schärfentiefe und Bewegungsunschärfe → Text → Störungen, Farbe, Korn */
import * as THREE from "three";

export interface Blick {
  fokus: number;
  blende: number;
  /** gerichtete Bewegungsunschärfe in Bildanteilen */
  wisch: [number, number];
  /** radiale Unschärfe zum Bildrand */
  zoom: number;
  /** weiche Unschärfe des ganzen Bildes, 0–1 */
  weich: number;
  rgb: number;
  glitch: number;
  riss: number;
  linse: number;
  weiss: number;
  rot: number;
  dunkel: number;
  stoss: [number, number, number, number];
  licht: number;
  bloom: number;
  vhs: number;
  /** Sättigung der Nicht-Rot-Töne */
  farbe: number;
  nebel: number;
  nebelfarbe: THREE.Color;
  /** Farbstimmung: [kaltblau, gold] je 0–1 */
  ton: [number, number];
}
export const blick = (): Blick => ({
  fokus: 3,
  blende: 0.5,
  wisch: [0, 0],
  zoom: 0,
  weich: 0,
  rgb: 0.0025,
  glitch: 0,
  riss: 0,
  linse: 0.04,
  weiss: 0,
  rot: 0,
  dunkel: 0,
  stoss: [0.5, 0.5, 0, 0],
  licht: 1,
  bloom: 0.8,
  vhs: 0.35,
  farbe: 0.45,
  nebel: 0.05,
  nebelfarbe: new THREE.Color(0.0045, 0.004, 0.005),
  ton: [0, 0],
});
const VS =
  "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }";
const HASH =
  "float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }";
type U = Record<string, THREE.IUniform>;

export class Kino {
  private a: THREE.WebGLRenderTarget;
  private rauch: THREE.WebGLRenderTarget;
  private c: THREE.WebGLRenderTarget;
  private d: THREE.WebGLRenderTarget;
  private b: THREE.WebGLRenderTarget[];
  private quad: THREE.Mesh;
  private s = new THREE.Scene();
  private kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private misch;
  private hell;
  private gauss;
  private scharf;
  private ende;
  /** Spiegelbild am Boden, von boden() gelesen */
  readonly spiegel = { sp: { value: null as THREE.Texture | null }, sm: { value: new THREE.Matrix4() } };
  private sk = new THREE.PerspectiveCamera();
  private srt: THREE.WebGLRenderTarget;
  /** von Rauch- und Textmaterialien gemeinsam benutzt */
  readonly tiefe: U;
  constructor(
    private r: THREE.WebGLRenderer,
    private w: number,
    private h: number,
  ) {
    const rt = (k: number, o = {}) =>
      new THREE.WebGLRenderTarget(Math.round(w / k), Math.round(h / k), {
        type: THREE.HalfFloatType,
        ...o,
      });
    this.a = rt(1, {
      samples: 4,
      depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType),
    });
    this.rauch = rt(2.5);
    this.c = rt(1);
    this.d = rt(1);
    this.b = [rt(4), rt(4)];
    this.srt = rt(2.5);
    this.spiegel.sp.value = this.srt.texture;
    this.tiefe = {
      tz: { value: this.a.depthTexture },
      nah: { value: 0.05 },
      fern: { value: 120 },
      mass: { value: new THREE.Vector2(w, h) },
    };
    const M = (u: U, f: string) =>
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: VS,
        fragmentShader: "varying vec2 v;" + f,
        depthTest: false,
        depthWrite: false,
      });
    this.misch = M(
      {
        t: { value: this.a.texture },
        ra: { value: this.rauch.texture },
        ne: { value: 0 },
        nf: { value: new THREE.Color() },
        ...this.tiefe,
      },
      `uniform sampler2D t,ra,tz; uniform float nah,fern,ne; uniform vec3 nf;
      void main(){ float z=nah*fern/(fern-texture2D(tz,v).r*(fern-nah)); vec3 c=texture2D(t,v).rgb; float f=1.-exp(-min(z,60.)*ne); c=mix(c,nf,f); vec4 s=texture2D(ra,v); gl_FragColor=vec4(c*(1.-s.a)+s.rgb,1.); }`,
    );
    this.hell = M(
      { t: { value: null }, px: { value: new THREE.Vector2(1 / w, 1 / h) } },
      "uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=min(texture2D(t,v+px*vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)).rgb,vec3(14.))*.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.7,1.8,l),1.); }",
    );
    this.gauss = M(
      { t: { value: null }, d: { value: new THREE.Vector2() } },
      "uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.14; float w=.14; for(int i=1;i<9;i++){ float g=.14*exp(-float(i*i)*.045); c+=(texture2D(t,v+d*float(i)).rgb+texture2D(t,v-d*float(i)).rgb)*g; w+=2.*g; } gl_FragColor=vec4(c/w,1.); }",
    );
    this.scharf = M(
      {
        t: { value: this.c.texture },
        fo: { value: 3 },
        ap: { value: 0 },
        we: { value: 0 },
        mb: { value: new THREE.Vector2() },
        zo: { value: 0 },
        zeit: { value: 0 },
        asp: { value: h / w },
        ...this.tiefe,
      },
      `uniform sampler2D t,tz; uniform float nah,fern,fo,ap,we,zo,zeit,asp; uniform vec2 mb; ${HASH}
      float dep(vec2 u){ return nah*fern/(fern-texture2D(tz,u).r*(fern-nah)); } float coc(float d){ return clamp(ap*(d-fo)/d,-1.,1.); }
      void main(){ vec2 c=v-.5; float cc=coc(dep(v)); vec2 mv=mb+c*zo; float j=h(gl_FragCoord.xy+zeit*61.);
        if(abs(cc)<.045&&length(mv)<.0015&&we<.01){ gl_FragColor=texture2D(t,v); return; }
        vec3 col=vec3(0.),wv=vec3(0.);
        for(int i=0;i<20;i++){ float f=(float(i)+j)/20., a=f*50.; vec2 o=vec2(cos(a),sin(a)/asp)*sqrt(f)*.022; float r=max(abs(cc),we); vec2 u=v+mv*(f-.5); float cs=coc(dep(u+o)); float e=cs>cc+.05?r:max(r,abs(cs)); vec3 s=min(texture2D(t,u+o*e).rgb,vec3(10.)); float k=1.+dot(s,vec3(.2))*.6; col+=s*k; wv+=k; }
        gl_FragColor=vec4(col/wv,1.); }`,
    );
    this.ende = M(
      {
        t: { value: this.d.texture },
        g: { value: this.b[0].texture },
        ...Object.fromEntries(
          "zeit rgb gl ri li we ro du li2 bl vh fa kb gd".split(" ").map((k) => [k, { value: 0 }]),
        ),
        st: { value: new THREE.Vector4() },
        asp: { value: h / w },
      },
      `uniform sampler2D t,g; uniform float zeit,rgb,gl,ri,li,we,ro,du,li2,bl,vh,fa,kb,gd,asp; uniform vec4 st; ${HASH}
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ float T=floor(zeit*30.); vec2 u=v;
        // Linse, Druckwelle, Störstreifen, Bildriss
        vec2 c=u-.5; u=.5+c*(1.+li*(dot(c,c)-.32));
        vec2 sd=(u-st.xy)*vec2(1.,asp); float sl=length(sd), sr=exp(-pow((sl-st.z)/.05,2.))*st.w; u-=sd/max(sl,.001)*sr*.045;
        float z1=floor(u.y*(9.+h(vec2(T,1.))*16.)), z2=floor(u.y*70.);
        float b1=step(1.-gl*.55,h(vec2(z1,T))), b2=step(1.-gl*.35,h(vec2(z2,T+5.)));
        u.x+=(h(vec2(z1,T+2.))-.5)*b1*gl*.34+(h(vec2(z2,T+3.))-.5)*b2*gl*.12;
        float rk=h(vec2(T,9.)); u.x+=step(rk,u.y)*ri*(h(vec2(T,8.))-.5)*.5; u.y=fract(u.y+step(.93,h(vec2(T,4.)))*gl*.12);
        u.x+=(sin(u.y*340.+zeit*40.)*.0004+(h(vec2(floor(u.y*480.),T))-.5)*.0011)*vh;
        vec2 ca=(u-.5)*rgb*(1.+dot(c,c)*4.)+vec2(gl*.02*b1+gl*.004+ri*.006,0.);
        vec3 k=vec3(texture2D(t,u+ca).r,texture2D(t,u).g,texture2D(t,u-ca).b);
        vec3 bg=texture2D(g,u).rgb; k+=vec3(texture2D(g,u+ca*2.).r,bg.gb)*bl; k+=vec3(1.,.5,.4)*sr*.1; k*=li2;
        // Farbwelt: Schwarz, Grau, Blutrot
        float l=dot(k,vec3(.3,.59,.11)); float rt=smoothstep(.05,.5,(k.r-max(k.g,k.b))/max(k.r,.001)); k=mix(vec3(l)*vec3(.97,.99,1.05),k,mix(fa,1.12,rt));
        float sc=smoothstep(.0,.6,l); k*=mix(vec3(1.),mix(vec3(.55,.85,1.5),vec3(.85,.98,1.2),sc),kb*(1.-rt*.7)); k*=mix(vec3(1.),mix(vec3(1.15,.85,.55),vec3(1.3,1.02,.62),sc),gd*(1.-rt*.6)); k=aces(k*1.12); k*=1.-smoothstep(.36,.98,length(c*vec2(1.05,.95)))*.72;
        k=pow(max(k,0.),vec3(1./2.2)); k=mix(k,k*k*(3.-2.*k),.45); float kl=dot(k,vec3(.33));
        k=mix(k,smoothstep(0.,.85,kl)*vec3(1.2,.06,.07)+vec3(.09,0.,.004),ro); k=k+(vec3(1.,.97,.96)-k)*we*(.35+.65*smoothstep(0.,.35,kl+we*.4));
        k*=1.-vh*.07*(.5+.5*sin(gl_FragCoord.y*2.1)); float bd=fract(v.y*.7-zeit*.16); k+=vh*.035*smoothstep(.96,1.,bd)*h(vec2(gl_FragCoord.x*.2,T));
        k+=(h(floor(gl_FragCoord.xy/1.5)+fract(zeit*7.13)*917.)-.5)*(.05-.02*kl);
        gl_FragColor=vec4(k*(1.-du),1.); }`,
    );
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.ende);
    this.quad.frustumCulled = false;
    this.s.add(this.quad);
  }
  private lauf(m: THREE.ShaderMaterial, zu: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(zu);
    this.r.render(this.s, this.kam);
  }
  zeige(
    szene: THREE.Scene,
    kamera: THREE.PerspectiveCamera,
    dunst: THREE.Scene,
    text: THREE.Scene,
    textkamera: THREE.Camera,
    zeit: number,
    b: Blick,
    nass?: THREE.Object3D[],
  ) {
    const r = this.r;
    r.autoClear = true;
    this.tiefe.nah.value = kamera.near;
    this.tiefe.fern.value = kamera.far;
    r.setClearColor(0, 1);
    const bo = nass?.filter((x) => x.visible) ?? [];
    if (bo.length) {
      // gespiegelte Kamera unter dem Boden
      const k = this.sk, p0 = kamera.getWorldPosition(new THREE.Vector3()), d = kamera.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(kamera.quaternion);
      k.up.set(up.x, -up.y, up.z).negate();
      k.position.set(p0.x, -p0.y, p0.z);
      k.lookAt(p0.x + d.x, -p0.y - d.y, p0.z + d.z);
      k.projectionMatrix.copy(kamera.projectionMatrix);
      k.projectionMatrixInverse.copy(kamera.projectionMatrixInverse);
      k.updateMatrixWorld(true);
      this.spiegel.sm.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
      bo.forEach((x) => (x.visible = false));
      r.setRenderTarget(this.srt);
      r.render(szene, k);
      bo.forEach((x) => (x.visible = true));
      r.shadowMap.autoUpdate = false;
    }
    r.setRenderTarget(this.a);
    r.render(szene, kamera);
    r.shadowMap.autoUpdate = true;
    r.setClearColor(0, 0);
    r.setRenderTarget(this.rauch);
    r.render(dunst, kamera);
    let u = this.misch.uniforms;
    u.ne.value = b.nebel;
    u.nf.value.copy(b.nebelfarbe);
    this.lauf(this.misch, this.c);
    const [p, q] = this.b;
    this.hell.uniforms.t.value = this.c.texture;
    this.lauf(this.hell, p);
    for (const k of [1.2, 3.4]) {
      this.gauss.uniforms.t.value = p.texture;
      this.gauss.uniforms.d.value.set((4 * k) / this.w, 0);
      this.lauf(this.gauss, q);
      this.gauss.uniforms.t.value = q.texture;
      this.gauss.uniforms.d.value.set(0, (4 * k) / this.h);
      this.lauf(this.gauss, p);
    }
    u = this.scharf.uniforms;
    u.fo.value = b.fokus;
    u.ap.value = b.blende;
    u.we.value = b.weich;
    u.mb.value.set(...b.wisch);
    u.zo.value = b.zoom;
    u.zeit.value = zeit;
    this.lauf(this.scharf, this.d);
    r.autoClear = false;
    r.setRenderTarget(this.d);
    r.clearDepth();
    r.render(text, textkamera);
    r.autoClear = true;
    u = this.ende.uniforms;
    const setz: Record<string, number> = {
      zeit, rgb: b.rgb, gl: b.glitch, ri: b.riss, li: b.linse, we: b.weiss, ro: b.rot,
      du: b.dunkel, li2: b.licht, bl: b.bloom, vh: b.vhs, fa: b.farbe, kb: b.ton[0], gd: b.ton[1],
    };
    for (const k in setz) u[k].value = setz[k];
    u.st.value.set(...b.stoss);
    this.lauf(this.ende, null);
  }
}
