// Nachbearbeitung: Tiefenschärfe, Überstrahlen, Farbsäume, Bewegungsunschärfe, Farbstimmung, Filmkorn
import * as THREE from "three";
export type Look = {
  focus: number;
  aperture: number;
  bloom: number;
  split: number;
  blur: [number, number];
  zoom: number;
  expo: number;
  warm: number;
  flash: number;
  fade: number;
  shock: [number, number, number, number];
};
const VS =
  "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }";
export class Film {
  private a: THREE.WebGLRenderTarget;
  private b: THREE.WebGLRenderTarget[];
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private s = new THREE.Scene();
  private bright: THREE.ShaderMaterial;
  private gauss: THREE.ShaderMaterial;
  private out: THREE.ShaderMaterial;
  constructor(
    private r: THREE.WebGLRenderer,
    private w: number,
    private h: number,
  ) {
    this.a = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: 4,
      depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType),
    });
    this.b = [0, 1].map(
      () =>
        new THREE.WebGLRenderTarget(w >> 2, h >> 2, {
          type: THREE.HalfFloatType,
        }),
    );
    const M = (u: Record<string, THREE.IUniform>, f: string) =>
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: VS,
        fragmentShader: "varying vec2 v;" + f,
        depthTest: false,
        depthWrite: false,
      });
    this.bright = M(
      { t: { value: null }, px: { value: new THREE.Vector2(1 / w, 1 / h) } },
      "uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=min(texture2D(t,v+px*vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)).rgb,vec3(12.))*.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.75,1.7,l),1.); }",
    );
    this.gauss = M(
      { t: { value: null }, d: { value: new THREE.Vector2() } },
      "uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.14; float w=.14; for(int i=1;i<9;i++){ float g=.14*exp(-float(i*i)*.045); c+=(texture2D(t,v+d*float(i)).rgb+texture2D(t,v-d*float(i)).rgb)*g; w+=2.*g; } gl_FragColor=vec4(c/w,1.); }",
    );
    this.out = M(
      {
        t: { value: null },
        z: { value: null },
        g: { value: null },
        near: { value: 0.05 },
        far: { value: 90 },
        focus: { value: 3 },
        ap: { value: 0 },
        bl: { value: 0 },
        sp: { value: 0 },
        mb: { value: new THREE.Vector2() },
        zo: { value: 0 },
        ex: { value: 1 },
        wa: { value: 0 },
        fl: { value: 0 },
        fa: { value: 1 },
        time: { value: 0 },
        asp: { value: h / w },
        sh: { value: new THREE.Vector4() },
      },
      `
      uniform sampler2D t,z,g; uniform float near,far,focus,ap,bl,sp,zo,ex,wa,fl,fa,time,asp; uniform vec2 mb; uniform vec4 sh;
      float dep(vec2 u){ float d=texture2D(z,u).r; return near*far/(far-d*(far-near)); } float coc(float d){ return clamp(ap*(d-focus)/d,-1.,1.); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 sd=(v-sh.xy)*vec2(1.,asp); float sl=length(sd), sr=exp(-pow((sl-sh.z)/.045,2.))*sh.w; vec2 v=v-sd/max(sl,.001)*sr*.03; vec2 c=v-.5; float j=h(gl_FragCoord.xy+time*61.), cc=coc(dep(v)); vec2 mv=mb+c*zo; float mo=length(mv); vec3 col=vec3(0.);
        vec2 ca=c*sp*(.4+dot(c,c)*3.); vec3 wv=vec3(0.);
        if(abs(cc)<.045&&mo<.0015){ col=vec3(texture2D(t,v+ca).r,texture2D(t,v).g,texture2D(t,v-ca).b); wv=vec3(1.); } else for(int i=0;i<18;i++){ float f=(float(i)+j)/18., a=f*48., e2=fract(f*7.); vec2 o=vec2(cos(a),sin(a)/asp)*sqrt(f)*.021; float r=abs(cc); vec2 u=v+mv*(f-.5)+ca*(e2*2.-1.)*1.4; float cs=coc(dep(u+o)); float e=cs>cc+.05?r:max(r,abs(cs)); vec3 s=min(texture2D(t,u+o*e).rgb,vec3(9.)); vec3 k=(1.+dot(s,vec3(.2))*.6)*vec3(.25+e2,.75+.5*(1.-abs(2.*e2-1.)),1.25-e2); col+=s*k; wv+=k; }
        col/=wv; col+=texture2D(g,v).rgb*bl; col+=vec3(1.,.9,.75)*sr*.12; col*=ex; float l=dot(col,vec3(.3,.59,.11)); col=mix(vec3(l),col,1.08); col*=mix(vec3(1.),vec3(1.1,.98,.8),wa); col=aces(col*1.05); col=mix(col*vec3(.94,.99,1.07),col*vec3(1.05,1.,.93),smoothstep(.08,.6,l));
        col*=1.-smoothstep(.35,.95,length(c*vec2(1.,.92)))*.62; col=mix(col,vec3(1.,.97,.92),fl); col=pow(max(col,0.),vec3(1./2.2)); col+=(h(gl_FragCoord.xy*.71+fract(time)*913.)-.5)*.062*(1.-l*.4); gl_FragColor=vec4(col*fa,1.); }`,
    );
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.out);
    this.s.add(this.quad);
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.s, this.cam);
  }
  render(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    time: number,
    l: Look,
  ) {
    this.r.setRenderTarget(this.a);
    this.r.render(scene, camera);
    const [p, q] = this.b;
    this.bright.uniforms.t.value = this.a.texture;
    this.pass(this.bright, p);
    for (const k of [1.2, 3.2]) {
      this.gauss.uniforms.t.value = p.texture;
      this.gauss.uniforms.d.value.set((4 * k) / this.w, 0);
      this.pass(this.gauss, q);
      this.gauss.uniforms.t.value = q.texture;
      this.gauss.uniforms.d.value.set(0, (4 * k) / this.h);
      this.pass(this.gauss, p);
    }
    const u = this.out.uniforms;
    u.t.value = this.a.texture;
    u.z.value = this.a.depthTexture;
    u.g.value = p.texture;
    u.near.value = camera.near;
    u.far.value = camera.far;
    u.focus.value = l.focus;
    u.ap.value = l.aperture;
    u.bl.value = l.bloom;
    u.sp.value = l.split;
    u.mb.value.set(...l.blur);
    u.zo.value = l.zoom;
    u.ex.value = l.expo;
    u.wa.value = l.warm;
    u.fl.value = l.flash;
    u.fa.value = l.fade;
    u.time.value = time;
    u.sh.value.set(...l.shock);
    this.pass(this.out, null);
  }
}
