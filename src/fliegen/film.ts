/** Realfilm als räumliche Szene: Figur auf gewölbter Tafel, Halle als Decke, Wand und Boden im Raum */
import * as THREE from "three";
import { staticFile } from "remotion";
import { NOISE } from "../kinshasa/figur";
export const BILDER = 1440;
/** Aufnahmekamera: Höhe, Abstand zur Figur, halbe Bildhöhe je Meter */
export const KH = 1.38, KA = 1.93, TA = Math.tan((25 * Math.PI) / 180);
const HOCH = 2 * KA * TA, BREIT = (HOCH * 9) / 16;
/** Bildpunkt (0–1, von oben links) → Ort auf der Figur */
export const ort = (u: number, w: number, z = 0) => new THREE.Vector3((u - 0.5) * BREIT, KH + (0.5 - w) * HOCH, z);

/** Bilder mit Datamosh (scripts/fliegen/mosh.py) */
const MOSH: [number, number][] = [[342, 369], [777, 798], [1298, 1321]];

export class Film {
  b = new THREE.Texture();
  m = new THREE.Texture();
  h = new THREE.Texture();
  /** Röntgenbild, nur für wenige Bilder vorhanden */
  x = new THREE.Texture();
  private xnr = -1;
  private nr = -1;
  constructor() {
    for (const t of [this.b, this.m, this.h]) {
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
    }
    this.b.colorSpace = this.h.colorSpace = THREE.SRGBColorSpace;
    this.h.wrapT = THREE.MirroredRepeatWrapping;
  }
  async ladeX(n: number) {
    if (n === this.xnr) return;
    const q = new Image();
    q.src = staticFile(`fliegen/x/${`${n}`.padStart(4, "0")}.jpg`);
    await q.decode();
    this.x.image = q;
    this.x.needsUpdate = true;
    this.xnr = n;
  }
  async lade(n: number) {
    const i = Math.max(0, Math.min(BILDER - 1, Math.round(n)));
    if (i === this.nr) return;
    const p = `${i}`.padStart(4, "0") + ".jpg",
      hol = async (o: string) => {
        const q = new Image();
        q.src = staticFile(`fliegen/${o !== "h" && MOSH.some(([a, e]) => i >= a && i <= e) ? "mosh/" : ""}${o}/${p}`);
        await q.decode();
        return q;
      },
      [b, m, h] = await Promise.all(["b", "m", "h"].map(hol));
    [this.b, this.m, this.h].forEach((t, k) => {
      if (t.image && t.image !== [b, m, h][k]) t.dispose();
      t.image = [b, m, h][k];
      t.needsUpdate = true;
    });
    this.nr = i;
  }
}

/** ein einzelnes früheres Filmbild (nur Figur) */
export class Spur {
  b = new THREE.Texture();
  m = new THREE.Texture();
  h = this.b;
  private nr = -1;
  constructor() {
    for (const t of [this.b, this.m]) { t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; }
    this.b.colorSpace = THREE.SRGBColorSpace;
  }
  async lade(n: number) {
    const i = Math.max(0, Math.min(BILDER - 1, Math.round(n)));
    if (i === this.nr) return;
    const q = await Promise.all(["b", "m"].map(async (o) => { const g = new Image(); g.src = staticFile(`fliegen/${o}/${`${i}`.padStart(4, "0")}.jpg`); await g.decode(); return g; }));
    [this.b, this.m].forEach((t, k) => { t.image = q[k]; t.needsUpdate = true; });
    this.nr = i;
  }
}

const figurGitter = new THREE.PlaneGeometry(BREIT, HOCH, 72, 128);
export class Person {
  gruppe = new THREE.Group();
  u;
  constructor(f: { b: THREE.Texture; m: THREE.Texture; x?: THREE.Texture }, echo = false) {
    this.u = {
      b: { value: f.b }, m: { value: f.m },
      licht: { value: 0.7 }, sil: { value: 0 }, deck: { value: 1 }, fuss: { value: 0 }, zeit: { value: 0 },
      /** Streiflicht: Richtung im Bild und Farbe */
      r1: { value: new THREE.Vector2(-1, 0.3) }, c1: { value: new THREE.Color(0, 0, 0) },
      r2: { value: new THREE.Vector2(1, 0.3) }, c2: { value: new THREE.Color(0, 0, 0) },
      /** Hauptlicht von der Seite, 0 = Originallicht */
      hl: { value: new THREE.Vector3(-0.6, 0.4, 0.7) }, form: { value: 0 },
      /** Lichtkegel: Mitte, Radius, Wirkung */
      spot: { value: new THREE.Vector4(0.5, 0.5, 0.3, 0) },
      /** Blitz: ganze Figur in einer Farbe (rgb, Stärke) */
      blitz: { value: new THREE.Vector4(1, 1, 1, 0) },
      xt: { value: f.x ?? f.m }, xr: { value: 0 },
      /** Laserpunkt: Orte innerhalb eines Bildes (Bewegungsunschärfe) und Helligkeit */
      lp: { value: Array.from({ length: 7 }, () => new THREE.Vector2(-9, -9)) }, lk: { value: 0 },
      /** Balken über den Augen */
      balken: { value: 0 },
      /** Streiflicht eines Blaulichts von links außen: Farbe und Richtung */
      pol: { value: new THREE.Color(0, 0, 0) }, polr: { value: new THREE.Vector3(-1, 0.1, 0.3) },
      /** Kamerablitz von vorn */
      foto: { value: 0 }, fotor: { value: new THREE.Vector3(0, 0.2, 1) },
      /** Leuchtkontur mit Schein nach außen */
      glanz: { value: 0 }, glanzf: { value: new THREE.Color(0.7, 0.85, 1.1) },
      /** Verzerrung auf dem Bass, 0–1 */
      verz: { value: 0 },
      /** Augen: Ort links/rechts im Bild und Farbe */
      auge: { value: new THREE.Vector4(-1, -1, -1, -1) }, augef: { value: new THREE.Color(0, 0, 0) },
      umriss: { value: 0 }, ton: { value: new THREE.Color(1, 1, 1) }, auf: { value: 1 },
    };
    const vs = `uniform sampler2D m; varying vec2 vv; void main(){ vv=uv; float a=textureLod(m,uv,6.).r; vec3 p=position; p.z+=.2*sqrt(clamp(a,0.,1.))-.12; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      kopf = `uniform sampler2D b,m; uniform float licht,sil,deck,fuss,zeit,form,umriss,auf; uniform vec2 r1,r2; uniform vec3 c1,c2,hl,ton; uniform vec4 spot,blitz; uniform sampler2D xt; uniform float xr,lk; uniform vec2 lp[7]; uniform float verz,foto; uniform vec3 pol,polr,fotor; varying vec2 vv; vec2 v; ${NOISE}
        // Welle durch den Körper und versetzte Streifen; v ist danach der verzerrte Bildort
        void biege(){ v=vv; if(verz>.002){ float z=floor(zeit*30.), s=floor(vv.y*34.), q=h31(vec3(s,z,3.)); v.x+=verz*(.02*sin(vv.y*19.-zeit*34.)+.012*sin(vv.y*47.+zeit*51.)+(q-.5)*.11*step(.8,h31(vec3(s,z,8.)))); v.y+=verz*.009*sin(vv.x*24.+zeit*40.); } }
        float weg(){ return auf>.995?1.:smoothstep(-.03,.06,auf*1.3-fbm(vec3(v*vec2(5.,9.),zeit*.3))-(1.-v.y)*.15); }`,
      farbe = new THREE.ShaderMaterial({
        uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: vs,
        fragmentShader: `${kopf}
        void main(){ biege(); float a=texture2D(m,v).r*weg()*deck; if(a<.004) discard; vec3 c=texture2D(b,v).rgb; float l=dot(c,vec3(.3,.59,.11));
          // Form aus der weichgezeichneten Maske und der Helligkeit
          vec2 e=vec2(.012,.007); float w=5.; vec2 g=vec2(textureLod(m,v+vec2(e.x,0.),w).r-textureLod(m,v-vec2(e.x,0.),w).r,textureLod(m,v+vec2(0.,e.y),w).r-textureLod(m,v-vec2(0.,e.y),w).r);
          vec2 f=vec2(dot(textureLod(b,v+vec2(.004,0.),2.).rgb-textureLod(b,v-vec2(.004,0.),2.).rgb,vec3(.33)),dot(textureLod(b,v+vec2(0.,.0023),2.).rgb-textureLod(b,v-vec2(0.,.0023),2.).rgb,vec3(.33)));
          vec3 n=normalize(vec3(-g*5.+f*1.6,1.)); float s=mix(1.,.06+1.5*pow(max(0.,dot(n,normalize(hl))),1.3),form);
          vec3 k=c*licht*s*ton;
          if(spot.w>0.){ float d=length((v-spot.xy)*vec2(.5625,1.))/spot.z; k*=mix(1.,smoothstep(1.,.55,d),spot.w); }
          k=mix(k,vec3(.0015,.0017,.002),sil);
          float r1a=1.-texture2D(m,v+normalize(r1)*vec2(.011,.0062)).r, r2a=1.-texture2D(m,v+normalize(r2)*vec2(.011,.0062)).r, w1=1.-textureLod(m,v+normalize(r1)*vec2(.05,.028),5.).r, w2=1.-textureLod(m,v+normalize(r2)*vec2(.05,.028),5.).r;
          k+=(c1*(r1a*.8+w1*w1*.45)+c2*(r2a*.8+w2*w2*.45))*(.07+l*1.45);
          if(umriss>0.){ float q=0.; for(int i=0;i<8;i++){ float x=float(i)*.785; q=max(q,1.-texture2D(m,v+vec2(cos(x),sin(x)*.5625)*.0035).r); } k=mix(k,vec3(l*.06)+vec3(.9,.97,1.1)*1.5*q,umriss); }
          // Blaulicht: streift über Falten und Kante, der Stoff nimmt die Farbe an
          if(pol.r+pol.b>.002){ float d=dot(n,normalize(polr)), ka=1.-texture2D(m,v+vec2(sign(polr.x)*.013,.002)).r, we=1.-textureLod(m,v+vec2(sign(polr.x)*.06,.01),5.).r; k+=pol*(pow(max(0.,d*1.05-.12),1.5)*.62+we*we*.3+ka*.55)*(.02+l*1.25)*mix(1.45,.07,smoothstep(.2,.66,v.x+(f.x+f.y)*.5)); }
          // Kamerablitz: hart von vorn, Mitte überstrahlt, Rand fällt ab
          if(foto>.002) k+=foto*c*vec3(1.,1.02,1.08)*(.35+2.3*pow(max(0.,dot(n,normalize(fotor))),2.))+foto*.012;
          // Laserpunkt: überstrahlter Kern mit körnigem Flimmern, der Stoff ringsum leuchtet grün mit
          if(lk>.01){ float ko=0., ho=0.; for(int i=0;i<7;i++){ vec2 d=(v-lp[i])*vec2(.5625,1.); float r2=dot(d,d); ko+=exp(-r2*160000.); ho+=exp(-sqrt(r2)*105.)*.5+exp(-sqrt(r2)*24.)*.06; } ko/=7.; ho/=7.;
            float sp=.7+.6*h31(vec3(floor(v*vec2(900.,1600.)),floor(zeit*60.))); k*=mix(vec3(1.),vec3(.25,.85,.3),min(1.,lk*ho*3.2)); k+=lk*(vec3(.4,4.6,.95)*ko*sp*1.5+vec3(.02,1.,.12)*ho*(.18+l*2.1)*mix(1.,sp,.3)); }
          if(xr>.002){ float x=texture2D(xt,v).r, x2=textureLod(xt,v,3.5).r; k=mix(k,vec3(.012,.022,.034)*(.4+l*1.6)+vec3(.62,.9,1.12)*(pow(x,1.5)*1.9+x2*.16),xr); }
          k=mix(k,blitz.rgb*(.92+.08*l),blitz.a);
          k*=mix(1.,smoothstep(0.,.42,v.y),fuss);
          gl_FragColor=vec4(k*a,a); }`,
      }),
      tief = new THREE.ShaderMaterial({ uniforms: this.u, colorWrite: false, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: `${kopf} void main(){ biege(); if(texture2D(m,v).r*weg()*deck<.5) discard; gl_FragColor=vec4(1.); }` });
    const f1 = new THREE.Mesh(figurGitter, farbe), f2 = new THREE.Mesh(figurGitter, tief);
    f1.renderOrder = echo ? 4 : 6;
    f2.renderOrder = 7;
    f2.visible = !echo;
    const bar = new THREE.Mesh(figurGitter, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: "varying vec2 vv; void main(){ vv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(0.,0.,.06),1.); }",
      fragmentShader: "uniform vec4 auge; uniform float balken; varying vec2 vv; void main(){ if(balken<.5||auge.x<0.) discard; vec2 s=vec2(.5625,1.), a=auge.xy*s, b=auge.zw*s, d=normalize(b-a), p=vv*s-(a+b)*.5; float x=abs(dot(p,d)), y=abs(dot(p,vec2(-d.y,d.x))), w=length(b-a)*1.12; if(x>w||y>.0175) discard; gl_FragColor=vec4(0.,0.,0.,1.); }" }));
    bar.renderOrder = 8.5;
    bar.position.y = KH;
    bar.frustumCulled = false;
    if (!echo) this.gruppe.add(bar);
    // Schein um die Figur und Augenlicht
    for (const augen of [0, 1]) {
    // Kontur folgt der Wölbung, das Augenlicht liegt auf einer ebenen Fläche in Kopftiefe
    const hof = new THREE.Mesh(figurGitter, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: augen ? "varying vec2 vv; void main(){ vv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(0.,0.,.06),1.); }" : vs,
      fragmentShader: `${kopf} uniform float glanz; uniform vec3 glanzf,augef; uniform vec4 auge;
        float licht0(vec2 o,float br){ vec2 d=(vv-o)*vec2(.5625,1.); float r=length(d*vec2(1./br,1.)); return exp(-r*r*90000.)*5.+exp(-r*95.)*.5+.35*exp(-abs(d.y)*900.-abs(d.x)*26.); }
        void main(){ biege(); vec3 k=vec3(0.);
          if(glanz>.002&&${1 - augen}==1){ float a=texture2D(m,v).r, w=0., s=0.; for(int i=0;i<12;i++){ float x=float(i)*.5236; vec2 d=vec2(cos(x),sin(x)*.5625); w=max(w,texture2D(m,v+d*.0045).r); s+=textureLod(m,v+d*.02,4.).r+textureLod(m,v+d*.045,5.).r; }
            k+=glanzf*glanz*(1.-a)*(w*3.+pow(s/24.,1.4)*1.1); }
          float da=step(0.,auge.x)*${augen}.; k+=augef*da*(licht0(auge.xy,1.25)+licht0(auge.zw,1.5)*.8);
          gl_FragColor=vec4(k*deck,1.); }` }));
    hof.renderOrder = 9;
    hof.position.y = KH;
    hof.frustumCulled = false;
    this.gruppe.add(hof);
    }
    for (const q of [f1, f2]) { q.position.y = KH; q.frustumCulled = false; }
    this.gruppe.add(f1, f2);
  }
}

const DECKE = 2.7, WEIT = 13;
/** Halle: das Bild wird von der Aufnahmekamera aus auf Boden, Rückwand und Decke geworfen */
export class Halle {
  netz: THREE.Mesh;
  u;
  constructor(f: Film, projektion: THREE.Texture) {
    this.u = {
      h: { value: f.h }, pt: { value: projektion }, licht: { value: 0.7 }, lampe: { value: 1 }, an: { value: 1 }, zeit: { value: 0 }, puls: { value: 0 }, pr: { value: 0 },
      pol: { value: new THREE.Color(0, 0, 0) }, foto: { value: 0 }, spot: { value: new THREE.Vector4(0, 0, 1, 0) }, blau: { value: 0 },
    };
    const nx = 90, ny = 150, p: number[] = [], uv: number[] = [], ix: number[] = [];
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = -0.7 + (2.4 * i) / nx, w = -0.45 + (1.9 * j) / ny,
          dx = (u - 0.5) * 2 * TA * (9 / 16), dy = (w - 0.5) * 2 * TA,
          bo = dy < -0.01 ? KH / -dy : 99, de = dy > 0.01 ? DECKE / dy : 99,
          // weiches Minimum: runde Übergänge statt Knick
          t = Math.pow(Math.pow(bo, -6) + Math.pow(de, -6) + Math.pow(WEIT, -6), -1 / 6);
        p.push(dx * t, KH + dy * t, KA - t);
        uv.push(u, w);
      }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    this.netz = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: "varying vec2 v; varying vec3 P; void main(){ v=uv; P=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }",
      fragmentShader: `uniform sampler2D h,pt; uniform float licht,lampe,an,zeit,puls,pr,blau,foto; uniform vec3 pol; uniform vec4 spot; varying vec2 v; varying vec3 P; ${NOISE}
      void main(){ vec2 r=max(vec2(0.),abs(v-.5)-.5); vec3 c=texture2D(h,v,min(7.,r.x*70.)).rgb; float l=dot(c,vec3(.33)); float rand=exp(-dot(r,r)*16.);
        // Leuchtfelder der Decke: gehen reihenweise an und atmen mit dem Bass
        float fe=smoothstep(.1,.45,l)*smoothstep(.52,.6,v.y); float reihe=floor((v.y-.55)*11.)/5.; float zu=h31(vec3(reihe*7.,floor(v.x*5.),2.));
        float sch=an*1.5-reihe-zu*.25; float ei=smoothstep(0.,.05,sch); ei*=mix(step(.45,h31(vec3(floor(zeit*24.),zu*9.,1.))),1.,smoothstep(.05,.22,sch));
        vec3 k=c*licht*mix(1.,ei*.55+.02,step(an,.995)*fe)*(.25+.75*an); k+=c*fe*ei*(lampe+puls*(.5+zu*1.6))*vec3(.92,1.,1.08);
        if(pr>0.&&P.y<.3){ vec2 q=vec2(P.x/5.4+.5,(-P.z-1.6)/7.2); if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ float t=texture2D(pt,q).r; k+=t*pr*(c*5.+.02)*(.55+.45*fbm(P*3.)); } }
        if(spot.w>0.){ float d=length(P.xy-spot.xy)/spot.z; k*=mix(1.,.02+smoothstep(1.,.5,d),spot.w); }
        // Widerschein auf Boden und Wand, links am stärksten
        k+=pol*(l+.004)*(1.-fe)*(.04+.75*smoothstep(.6,-3.,P.x))*(P.y<.3?1.2:.8)+c*foto*.5*(1.-fe);
        gl_FragColor=vec4(k*rand,1.); }`,
    }));
    this.netz.frustumCulled = false;
  }
}

/** Wand aus Bildschirmen mit verschiedenen Ausschnitten des Films */
export class Monitorwand {
  gruppe = new THREE.Group();
  private l: { u: Record<string, THREE.IUniform>; an: number }[] = [];
  constructor(f: Film, text: THREE.Texture, zeiten: number[]) {
    const g = new THREE.PlaneGeometry(1, 1), ra = new THREE.MeshStandardMaterial({ color: "#0b0c0e", roughness: 0.5, metalness: 0.6 });
    const feld = [[0.5, 0.72, 0.16], [0.5, 0.45, 0.5], [0.62, 0.38, 0.14], [0.8, 0.86, 0.2], [0.5, 0.74, 0.3], [0.36, 0.55, 0.2], [0.55, 0.36, 0.22], [0.5, 0.5, 1], [0.48, 0.7, 0.12]];
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 5; x++) {
        const i = y * 5 + x, a = (x - 2) * 0.3, b = 1.12, h = 0.74, t = i % 7 === 3 ? 1 : 0, q = feld[(i * 5 + y) % 9],
          u = { b: { value: f.b }, tx: { value: text }, feld: { value: new THREE.Vector4(q[0], q[1], q[2], t) }, zeile: { value: (i * 3) % 4 }, zeit: { value: 0 }, an: { value: 0 }, saat: { value: i }, puls: { value: 0 } },
          m = new THREE.Mesh(g, new THREE.ShaderMaterial({
            uniforms: u, vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
            fragmentShader: `uniform sampler2D b,tx; uniform vec4 feld; uniform float zeile,zeit,an,saat,puls; varying vec2 v; ${NOISE}
            void main(){ vec2 c=v-.5; vec2 u=.5+c*(1.+dot(c,c)*.18); float z=floor(zeit*24.); float st=step(.985,h31(vec3(floor(u.y*18.),z,saat))); u.x+=st*.06;
              vec2 q=feld.xy+(u-.5)*vec2(feld.z*1.51,feld.z*.5625); vec3 k=texture2D(b,q).rgb*1.5; float l=dot(k,vec3(.3,.59,.11)); k=mix(vec3(l),k,.35)*vec3(.72,.92,1.15);
              if(feld.w>.5) k=vec3(.8,.93,1.1)*texture2D(tx,vec2(u.x,(3.-zeile+u.y)/4.)).r;
              float ra=h31(vec3(floor(u*vec2(150.,100.)),z)); k=mix(vec3(ra*.35),k,smoothstep(.12,.3,an)); k*=.72+.28*sin(u.y*460.); k*=1.-smoothstep(.36,.52,max(abs(c.x),abs(c.y)));
              float ein=smoothstep(0.,.1,an); k*=smoothstep(1.,.0,abs(c.y)*2.-ein*1.1)*step(.001,an); k+=vec3(1.1)*exp(-an*16.)*step(.001,an); gl_FragColor=vec4(k*(.75+puls*.5)+.0015,1.); }`,
          }));
        m.scale.set(b, h, 1);
        m.position.set(Math.sin(a) * 4.2, 0.55 + y * 0.82, -3.3 + (1 - Math.cos(a)) * 4.2);
        m.rotation.y = -a;
        const k = new THREE.Mesh(new THREE.BoxGeometry(b * 1.04, h * 1.06, 0.3), ra);
        k.position.copy(m.position).add(new THREE.Vector3(Math.sin(a) * 0.16, 0, -0.16 * Math.cos(a)));
        k.rotation.y = -a;
        this.gruppe.add(m, k);
        this.l.push({ u, an: zeiten[Math.min(zeiten.length - 1, Math.floor((Math.abs(x - 2) + Math.abs(y - 1.4)) * 0.95))] + ((i * 7) % 5) * 0.03 });
      }
  }
  setze(t: number, bass: number) {
    for (const { u, an } of this.l) { u.zeit.value = t; u.an.value = Math.max(0, t - an); u.puls.value = bass; }
  }
}
