import { AbsoluteFill, Img, interpolate, random } from "remotion";
import {
  asset,
  at,
  Copy,
  Cutout,
  Flip,
  INK,
  p,
  Particles,
  RED,
  Slam,
  Stamp,
} from "./fx";

type S = React.FC<{ f: number }>;
const DARK = "radial-gradient(circle at 50% 60%, #24252d, #070709 70%)";
const REDBG = `radial-gradient(circle at 50% 45%, #f5203a, ${RED} 45%, #8f0510)`;
const de = (n: number) => Math.round(n).toLocaleString("de-DE");

const Diamond: React.FC<{ f: number; black?: boolean; size: number }> = ({
  f,
  black,
  size,
}) => {
  const shine = (i: number) =>
    black ? 0 : 45 + 45 * Math.sin(f / 7 + i * 1.9);
  const facets = [
    "60,0 0,70 100,70",
    "60,0 160,0 100,70",
    "160,0 100,70 220,70",
    "160,0 260,0 220,70",
    "260,0 320,70 220,70",
    "0,70 100,70 160,250",
    "100,70 220,70 160,250",
    "220,70 320,70 160,250",
  ];
  return (
    <svg
      viewBox="-10 -10 340 270"
      width={size}
      style={{
        overflow: "visible",
        filter: black
          ? undefined
          : "drop-shadow(0 0 60px rgba(170,215,255,.7))",
      }}
    >
      {facets.map((d, i) => (
        <polygon
          key={i}
          points={d}
          fill={black ? "#000" : `hsl(208 55% ${45 + shine(i) / 2}%)`}
          stroke={black ? "#333" : "white"}
          strokeWidth={1.5}
        />
      ))}
    </svg>
  );
};

const GEMS = [
  { n: "stern.png", x: 60, y: 790, w: 350 },
  { n: "degen.png", x: 450, y: 760, w: 190 },
  { n: "mond.png", x: 700, y: 780, w: 310 },
  { n: "aigrette.png", x: 150, y: 1230, w: 310 },
  { n: "schleife.png", x: 640, y: 1220, w: 210 },
];
const Gems: React.FC<{ f: number; on: number; reveal: number }> = ({
  f,
  on,
  reveal,
}) => (
  <>
    {GEMS.map((g, i) => {
      const e = p(f, on + i * 5, 12);
      return (
        <Cutout
          key={g.n}
          name={g.n}
          f={f}
          reveal={reveal + i * 5}
          style={{
            left: g.x,
            top: g.y,
            width: g.w,
            opacity: e,
            scale: String(0.4 + 0.6 * e),
            rotate: `${(1 - e) * 60 + Math.sin(f / 22 + i) * 4}deg`,
            filter: "drop-shadow(0 0 30px rgba(255,255,255,.25))",
          }}
        />
      );
    })}
  </>
);

export const Hook: S = ({ f }) => {
  const t2 = at(5);
  const sum = interpolate(f, [at(11), at(13)], [0, 113], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s = Math.min(299, f * 4);
  return (
    <AbsoluteFill style={{ background: DARK }}>
      <Cutout
        name="mond.png"
        f={f}
        reveal={2}
        style={{
          left: 240,
          top: 910,
          width: 640,
          rotate: `${f / 5 - 12}deg`,
          scale: String(1 + f / 700),
          filter: "drop-shadow(0 0 80px rgba(180,215,255,.45))",
        }}
      />
      <Particles f={f} n={50} seed="hook" speed={1.5} />
      {f < t2 ? (
        <Copy>
          <div style={{ fontSize: 118 }}>NUR WENIGE</div>
          <div style={{ fontSize: 172, color: RED }}>MINUTEN.</div>
          <div
            style={{
              fontSize: 80,
              marginTop: 24,
              letterSpacing: 0,
              fontVariantNumeric: "tabular-nums",
              opacity: 0.8,
            }}
          >
            0{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
          </div>
        </Copy>
      ) : (
        <Copy>
          <Slam f={f} on={at(6)} size={76}>
            JUWELEN FÜR ÜBER
          </Slam>
          <Slam f={f} on={at(11)} size={330} color={RED}>
            {de(sum)}
          </Slam>
          <Slam f={f} on={at(13)} size={134}>
            MIO. EURO
          </Slam>
        </Copy>
      )}
    </AbsoluteFill>
  );
};

export const Dresden: S = ({ f }) => {
  const k = f - at(15);
  return (
    <AbsoluteFill
      style={{ background: "linear-gradient(#05060c, #151b31 60%, #3a1218)" }}
    >
      <div
        style={{
          position: "absolute",
          left: 800,
          top: 920,
          width: 170,
          height: 170,
          borderRadius: "50%",
          background: "#dfe6ff",
          boxShadow: "0 0 140px #aabbff",
        }}
      />
      {[0, 1].map((layer) => (
        <svg
          key={layer}
          viewBox="0 0 1080 900"
          width={1300}
          style={{
            position: "absolute",
            left: -110 - k * (layer ? 0.7 : 0.25),
            top: layer ? 1000 : 880,
            scale: String(1 + k * 0.0006),
          }}
        >
          <path
            fill={layer ? "#000" : "#10142a"}
            d={
              layer
                ? "M0 900V420h90v-60h70v60h70V300l20-60 14-130 14 130 20 60v120h110v-40h60v40h60v-90c0-110 60-170 125-190l8-60 8 60c65 20 125 80 125 190v90h80v-80l30-60 30 60v80h200v480Z"
                : "M0 900V360h120V220l25-90 25 90v140h200v-60h140v60h180V180l22-120 22 120v180h346v540Z"
            }
          />
        </svg>
      ))}
      <Particles f={f} n={90} seed="snow" speed={5} />
      <Copy>
        <Slam f={f} on={at(15)} size={176}>
          DRESDEN.
        </Slam>
        <div style={{ marginTop: 34 }}>
          <Flip f={f} on={at(16)} text="25.11.2019" size={108} />
        </div>
        <div style={{ marginTop: 34 }}>
          <Slam f={f} on={at(19)} size={100}>
            KURZ VOR 5 UHR
          </Slam>
        </div>
      </Copy>
    </AbsoluteFill>
  );
};

export const BreakIn: S = ({ f }) => {
  const cut = at(24),
    climb = at(28),
    vault = at(32),
    axe = at(36);
  if (f < vault) {
    const zoom = 1 + p(f, climb + 4, vault - climb) ** 2 * 5;
    const fall = Math.max(0, f - at(27) - 7);
    return (
      <AbsoluteFill style={{ background: "#0b0c10" }}>
        <AbsoluteFill
          style={{ scale: String(zoom), transformOrigin: "540px 1080px" }}
        >
          <AbsoluteFill
            style={{
              background:
                "repeating-linear-gradient(0deg,#17181e 0 90px,#0c0d11 90px 96px)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 260,
              top: 740,
              width: 560,
              height: 700,
              border: "34px solid #2b2d35",
              borderRadius: "280px 280px 0 0",
              background: "radial-gradient(circle,#0c8a55,#02170e 75%)",
              overflow: "hidden",
            }}
          >
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: 40 + i * 85,
                  top: -20,
                  width: 20,
                  height: 760,
                  background: "linear-gradient(90deg,#111,#6a6d78,#111)",
                  translate: `0 ${i > 0 && i < 5 ? fall * fall * 4 : 0}px`,
                  rotate: `${i > 0 && i < 5 ? fall * (i - 2.5) * 1.5 : 0}deg`,
                }}
              />
            ))}
          </div>
          {f < climb
            ? Array.from({ length: 34 }, (_, i) => {
                const life = (f + i * 3) % 12;
                const a = random(`sp${i}`) * Math.PI * 2;
                return (
                  <div
                    key={i}
                    style={{
                      position: "absolute",
                      left:
                        330 +
                        ((f - cut) / (climb - cut)) * 400 +
                        Math.cos(a) * life * 22,
                      top: 1080 + Math.sin(a) * life * 16 + life * life * 2,
                      width: 12,
                      height: 5,
                      rotate: `${a}rad`,
                      background: "#ffd27a",
                      boxShadow: "0 0 18px #ff9020",
                      opacity: 1 - life / 12,
                    }}
                  />
                );
              })
            : null}
        </AbsoluteFill>
        <Copy>
          <Slam f={f} on={at(25)} size={130}>
            GITTER
          </Slam>
          <Slam f={f} on={at(27)} size={110} color={RED}>
            DURCHTRENNT.
          </Slam>
          <Slam f={f} on={at(29)} size={84}>
            DURCHS FENSTER
          </Slam>
        </Copy>
      </AbsoluteFill>
    );
  }
  const hits = [at(38), at(42), at(44)].filter((h) => f >= h);
  const burst = Math.max(0, f - at(44));
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 50% 60%, #0f8a57, #03231a 50%, #010605)",
      }}
    >
      <Cutout
        name="perlen.png"
        f={f}
        reveal={vault}
        style={{
          left: 290,
          top: 740,
          width: 500,
          scale: String(1 + (f - vault) / 900),
          filter: "drop-shadow(0 0 60px rgba(120,255,190,.5))",
        }}
      />
      <AbsoluteFill
        style={{
          background: `linear-gradient(115deg, transparent ${(((f - vault) * 2) % 160) - 20}%, rgba(255,255,255,.25) ${(((f - vault) * 2) % 160) - 10}%, transparent ${((f - vault) * 2) % 160}%)`,
        }}
      />
      <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        {burst === 0
          ? hits.map((_, h) =>
              Array.from({ length: 16 }, (__, i) => {
                const a = (i / 16) * Math.PI * 2 + random(`c${h}${i}`) * 0.3;
                const cx = [430, 690, 540][h],
                  cy = [980, 1160, 1080][h];
                const l = 180 + random(`l${h}${i}`) * 520;
                return (
                  <polyline
                    key={`${h}${i}`}
                    fill="none"
                    stroke="white"
                    strokeWidth={4}
                    opacity={0.85}
                    points={`${cx},${cy} ${cx + Math.cos(a) * l * 0.5},${cy + Math.sin(a) * l * 0.5} ${cx + Math.cos(a + 0.18) * l},${cy + Math.sin(a + 0.18) * l}`}
                  />
                );
              }),
            )
          : Array.from({ length: 60 }, (_, i) => {
              const a = random(`a${i}`) * Math.PI * 2,
                d = burst * (18 + random(`d${i}`) * 50),
                s = 20 + random(`s${i}`) * 80;
              return (
                <polygon
                  key={i}
                  points={`0,${-s} ${s * 0.6},${s * 0.5} ${-s * 0.5},${s * 0.3}`}
                  fill="rgba(215,255,240,.6)"
                  stroke="white"
                  transform={`translate(${540 + Math.cos(a) * d} ${1080 + Math.sin(a) * d + burst * burst}) rotate(${burst * 14 * (random(`r${i}`) - 0.5)})`}
                />
              );
            })}
      </svg>
      <Copy>
        {f < axe ? (
          <>
            <Slam f={f} on={at(33)} size={96}>
              INS
            </Slam>
            <Slam f={f} on={at(34)} size={178}>
              GRÜNE
            </Slam>
            <Slam f={f} on={at(35)} size={178}>
              GEWÖLBE.
            </Slam>
          </>
        ) : (
          <>
            <Slam f={f} on={at(36)} size={96}>
              MIT EINER
            </Slam>
            <Slam f={f} on={at(38)} size={330} color={RED}>
              AXT.
            </Slam>
          </>
        )}
      </Copy>
    </AbsoluteFill>
  );
};

export const Loot: S = ({ f }) => {
  const gone = at(50);
  if (f >= gone)
    return (
      <AbsoluteFill style={{ background: REDBG }}>
        <Gems f={f} on={0} reveal={9999} />
        <Copy>
          <Slam f={f} on={gone} size={320}>
            WEG!
          </Slam>
        </Copy>
      </AbsoluteFill>
    );
  const count = (a: number, b: number, to: number) =>
    de(p(f, at(a), at(b) - at(a)) * to);
  return (
    <AbsoluteFill style={{ background: DARK }}>
      <Gems f={f} on={at(45)} reveal={at(45) + 8} />
      <Particles f={f} n={40} seed="loot" color="#cfe6ff" speed={2} />
      {f < at(47) ? (
        <Copy>
          <Slam f={f} on={at(45)} size={230} color={RED}>
            {count(45, 46, 21)}
          </Slam>
          <Slam f={f} on={at(46)} size={94}>
            SCHMUCKSTÜCKE.
          </Slam>
        </Copy>
      ) : (
        <Copy>
          <Slam f={f} on={at(47)} size={76}>
            RUND
          </Slam>
          <Slam f={f} on={at(48)} size={210} color={RED}>
            {count(48, 49, 4300)}
          </Slam>
          <Slam f={f} on={at(49)} size={134}>
            DIAMANTEN.
          </Slam>
        </Copy>
      )}
    </AbsoluteFill>
  );
};

export const Escape: S = ({ f }) => {
  const burn = at(59);
  if (f < burn) {
    const blue = Math.floor(f / 5) % 2 === 0;
    return (
      <AbsoluteFill style={{ background: "#05060a" }}>
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at ${blue ? 15 : 85}% 75%, ${blue ? "#1846ff" : RED}, transparent 60%)`,
          }}
        />
        {[...GEMS].map((g, i) => (
          <Img
            key={g.n}
            src={asset(g.n)}
            style={{
              position: "absolute",
              left: g.x,
              top: g.y,
              width: g.w,
              filter: "brightness(0)",
              opacity: 1 - p(f, at(55) + i * 3, 10),
              translate: `0 ${-p(f, at(55) + i * 3, 10) * 160}px`,
            }}
          />
        ))}
        <Copy>
          <Slam f={f} on={at(53)} size={92}>
            POLIZEI TRIFFT EIN.
          </Slam>
          <Slam f={f} on={at(57)} size={190}>
            TÄTER
          </Slam>
          <Slam f={f} on={at(58)} size={104} color={RED}>
            VERSCHWUNDEN.
          </Slam>
        </Copy>
      </AbsoluteFill>
    );
  }
  const flick = 0.75 + random(`fl${f}`) * 0.25;
  return (
    <AbsoluteFill style={{ background: "#080505" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% 68%, rgba(255,110,10,${flick}), rgba(120,20,0,.6) 35%, transparent 65%)`,
        }}
      />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 60 + i * 440,
            top: 700,
            width: 80,
            height: 760,
            background: "linear-gradient(90deg,#000,#2a1510,#000)",
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 1450,
          bottom: 0,
          background: "linear-gradient(#2a0d04,#000 60%)",
        }}
      />
      {Array.from({ length: 70 }, (_, i) => {
        const l = (f * (1 + random(`v${i}`)) + random(`o${i}`) * 40) % 40,
          s = (150 + random(`z${i}`) * 130) * (1 - l / 40);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left:
                280 + random(`x${i}`) * 520 + Math.sin(l / 5 + i) * 25 - s / 2,
              top: 1330 - l * 15 - s / 2,
              width: s,
              height: s * 1.4,
              borderRadius: "50% 50% 45% 45%",
              background:
                "radial-gradient(circle,#ffe27a,#ff7a10 45%,transparent 70%)",
              mixBlendMode: "screen",
              opacity: 0.8,
            }}
          />
        );
      })}
      <svg
        viewBox="0 0 800 240"
        width={860}
        style={{ position: "absolute", left: 110, top: 1235 }}
      >
        <path
          fill="#000"
          d="M20 170c0-50 30-62 110-72C190 40 230 20 330 20h90c90 0 130 30 190 76 110 8 160 24 165 74v22H20Z"
        />
        <circle cx="180" cy="190" r="48" />
        <circle cx="620" cy="190" r="48" />
        <path
          fill="#ff8a20"
          opacity={flick}
          d="M215 94c40-36 70-48 120-50v50ZM355 44h65c60 2 90 20 130 50H355Z"
        />
      </svg>
      <Particles
        f={f}
        n={70}
        seed="ember"
        color="#ffa040"
        up
        speed={9}
        size={9}
      />
      <Copy>
        <Slam f={f} on={at(59)} size={92}>
          KURZ DARAUF
        </Slam>
        <Slam f={f} on={at(61)} size={128}>
          BRENNT EIN
        </Slam>
        <Slam f={f} on={at(63)} size={230} color="#ffb040">
          AUTO.
        </Slam>
      </Copy>
    </AbsoluteFill>
  );
};

export const Raid: S = ({ f }) => {
  const go = at(70);
  if (f < go)
    return (
      <AbsoluteFill style={{ background: REDBG }}>
        <Cutout
          name="polizei2.png"
          f={f}
          reveal={at(68) + 4}
          style={{
            left: 230 + (1 - p(f, at(67), 14)) * 900,
            top: 780,
            width: 640,
            scale: String(1 + (f - at(67)) / 500),
            filter: "drop-shadow(0 0 50px rgba(0,0,0,.6))",
          }}
        />
        <Copy top={350}>
          <Slam f={f} on={at(67)} size={190} color={INK}>
            EIN JAHR
          </Slam>
          <Slam f={f} on={at(69)} size={190}>
            SPÄTER.
          </Slam>
        </Copy>
      </AbsoluteFill>
    );
  const z = 1 + (f - at(67)) / 900;
  return (
    <AbsoluteFill style={{ background: REDBG }}>
      <Img
        src={asset("haus.jpg")}
        style={{
          position: "absolute",
          left: -500,
          top: 0,
          height: 1920,
          maxWidth: "none",
          filter: "grayscale(1) brightness(.32) contrast(1.3) blur(5px)",
          opacity: p(f, go, 8),
          scale: String(z),
        }}
      />
      <Cutout
        name="polizei.png"
        f={f}
        reveal={go}
        style={{
          left: 60 - (1 - p(f, go, 8)) * 300,
          top: 700,
          width: 900,
          scale: String(z),
          filter: "drop-shadow(0 0 50px rgba(0,0,0,.6))",
        }}
      />
      <AbsoluteFill
        style={{
          background: `linear-gradient(${95 + Math.sin(f / 12) * 25}deg, transparent 42%, rgba(255,255,255,.28) 50%, transparent 58%)`,
          opacity: p(f, go, 6),
        }}
      />
      <Copy top={350}>
        <>
          <Slam f={f} on={go} size={242} color={RED}>
            RAZZIA
          </Slam>
          <Slam f={f} on={at(72)} size={150}>
            IN BERLIN.
          </Slam>
        </>
      </Copy>
    </AbsoluteFill>
  );
};

export const Trial: S = ({ f }) => {
  const show = at(75),
    hush = at(80);
  const z = 1 + (f - at(73)) / 1100;
  return (
    <AbsoluteFill style={{ background: REDBG }}>
      <AbsoluteFill style={{ background: DARK, opacity: p(f, hush, 10) }} />
      <Cutout
        name="mann.png"
        f={f}
        reveal={show}
        style={{
          left: -20,
          top: 880 + (1 - p(f, at(73), 18)) * 900,
          width: 1150,
          scale: String(z),
          transformOrigin: "50% 40%",
          filter: `grayscale(${p(f, hush, 10)})`,
          maskImage: "linear-gradient(black 80%, transparent 99%)",
        }}
      >
        {/* Augenbalken: Persönlichkeitsschutz */}
        <div
          style={{
            position: "absolute",
            left: "26%",
            top: "26.5%",
            width: "22%",
            height: "6.5%",
            background: "#000",
            rotate: "-4deg",
          }}
        />
      </Cutout>
      <Copy top={350}>
        {f < show ? (
          <>
            <Slam f={f} on={at(73)} size={190} color={INK}>
              JANUAR
            </Slam>
            <Flip f={f} on={at(74)} text="2022" size={190} dark />
          </>
        ) : f < hush ? (
          <>
            <Slam f={f} on={show} size={168}>
              6 MÄNNER
            </Slam>
            <Slam f={f} on={at(78)} size={126} color={INK}>
              VOR GERICHT.
            </Slam>
          </>
        ) : (
          <>
            <Slam f={f} on={hush} size={120}>
              UND SIE
            </Slam>
            <Slam f={f} on={at(81)} size={144} color={RED}>
              SCHWEIGEN.
            </Slam>
          </>
        )}
      </Copy>
    </AbsoluteFill>
  );
};

export const Deal: S = ({ f }) => {
  const deal = at(90);
  if (f < deal)
    return (
      <AbsoluteFill style={{ background: DARK }}>
        <Gems f={f} on={at(82) - 10} reveal={at(85)} />
        <Particles f={f} n={50} seed="back" color="#cfe6ff" up speed={3} />
        <Copy>
          <Slam f={f} on={at(85)} size={120}>
            EIN GROSSTEIL
          </Slam>
          <Slam f={f} on={at(87)} size={150}>
            DER BEUTE
          </Slam>
          <Slam f={f} on={at(88)} size={132} color={RED}>
            TAUCHT AUF.
          </Slam>
        </Copy>
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill style={{ background: REDBG }}>
      {/* Bleibt bewusst Silhouette: Zuordnung des Fotos ist nicht belegt */}
      <Img
        src={asset("gericht.png")}
        style={{
          position: "absolute",
          left: -330 - (f - deal) * 1.6,
          top: 1010,
          width: 2000,
          maxWidth: "none",
          filter: "brightness(0)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 1370,
          bottom: 0,
          background: "#000",
        }}
      />
      <Copy top={350}>
        <Slam f={f} on={at(93)} size={300} color={INK}>
          DEAL.
        </Slam>
        <Slam f={f} on={at(94)} size={116}>
          GESTÄNDNISSE
        </Slam>
        <Slam f={f} on={at(95)} size={70} color={INK}>
          GEGEN
        </Slam>
        <Slam f={f} on={at(96)} size={94}>
          MILDERE STRAFEN
        </Slam>
      </Copy>
    </AbsoluteFill>
  );
};

const Person: React.FC<{ color: string; style: React.CSSProperties }> = ({
  color,
  style,
}) => (
  <svg viewBox="0 0 100 190" width={150} style={style}>
    <circle cx="50" cy="32" r="27" fill={color} />
    <path d="M4 190V110c0-30 18-44 46-44s46 14 46 44v80Z" fill={color} />
  </svg>
);

export const Verdict: S = ({ f }) => {
  const five = at(102),
    free = at(112);
  return (
    <AbsoluteFill style={{ background: DARK }}>
      <AbsoluteFill
        style={{
          background:
            "conic-gradient(from 160deg at 50% -5%, transparent, rgba(255,255,255,.16) 20deg, transparent 40deg)",
        }}
      />
      <Particles f={f} n={40} seed="court" speed={1} />
      <div
        style={{
          position: "absolute",
          left: 65,
          top: 1000,
          display: "flex",
          gap: 10,
        }}
      >
        {Array.from({ length: 6 }, (_, i) => {
          const hit = i < 5 ? f >= five + i * 4 : f >= free;
          const e = p(f, i < 5 ? five + i * 4 : free, 8);
          return (
            <Person
              key={i}
              color={hit ? (i < 5 ? RED : "white") : "#000"}
              style={{
                scale: String(hit ? 1 + (1 - e) * 0.5 : 1),
                filter: hit
                  ? `drop-shadow(0 0 40px ${i < 5 ? RED : "white"})`
                  : "drop-shadow(0 0 3px #888)",
                opacity: p(f, at(98) + i * 3, 8),
              }}
            />
          );
        })}
      </div>
      <Copy>
        {f < five ? (
          <>
            <Flip f={f} on={at(98)} text="05.2023" size={150} />
            <div style={{ marginTop: 30 }}>
              <Slam f={f} on={at(101)} size={226}>
                URTEIL:
              </Slam>
            </div>
          </>
        ) : f < at(104) ? (
          <>
            <Slam f={f} on={five} size={330} color={RED}>
              5
            </Slam>
            <Slam f={f} on={at(103)} size={100}>
              SCHULDSPRÜCHE.
            </Slam>
          </>
        ) : f < free ? (
          <>
            <Slam f={f} on={at(104)} size={84}>
              BIS ZU
            </Slam>
            <Slam f={f} on={at(106)} size={216} color={RED}>
              6 JAHRE
            </Slam>
            <Slam f={f} on={at(109)} size={160}>
              3 MONATE
            </Slam>
          </>
        ) : (
          <>
            <Slam f={f} on={free} size={330}>
              1
            </Slam>
            <Slam f={f} on={at(113)} size={138}>
              FREISPRUCH.
            </Slam>
          </>
        )}
      </Copy>
    </AbsoluteFill>
  );
};

export const Missing: S = ({ f }) => {
  const name = at(120),
    where = at(129),
    stamp = at(131) + 22;
  const black = f < name || f >= where;
  const carat = (p(f, at(125), at(128) - at(125)) * 49.84)
    .toFixed(2)
    .replace(".", ",");
  return (
    <AbsoluteFill style={{ background: f >= where ? REDBG : DARK }}>
      <div
        style={{
          position: "absolute",
          left: 190,
          top: 870 + Math.sin(f / 18) * 18,
          scale: String(1 + (f - at(114)) / 1600),
          filter: f < name ? "drop-shadow(0 0 5px #9ab)" : undefined,
        }}
      >
        <Diamond f={f} black={black} size={700} />
      </div>
      <Particles
        f={f}
        n={50}
        seed="end"
        color={f >= where ? "#000" : "#cfe6ff"}
        speed={1.5}
      />
      <Copy top={350}>
        {f < name ? (
          <>
            <Slam f={f} on={at(115)} size={150}>
              EIN SCHATZ
            </Slam>
            <Slam f={f} on={at(117)} size={250} color={RED}>
              FEHLT.
            </Slam>
          </>
        ) : f < at(123) ? (
          <>
            <Slam f={f} on={name} size={150}>
              DER
            </Slam>
            <Slam f={f} on={at(121)} size={134}>
              SÄCHSISCHE
            </Slam>
            <Slam f={f} on={at(122)} size={220}>
              WEISSE.
            </Slam>
          </>
        ) : f < where ? (
          <>
            <Slam f={f} on={at(125)} size={260} color="#cfe6ff">
              {carat}
            </Slam>
            <Slam f={f} on={at(128)} size={190}>
              KARAT.
            </Slam>
          </>
        ) : (
          <>
            <Slam f={f} on={where} size={250} color={INK}>
              WO IST
            </Slam>
            <Slam f={f} on={at(131)} size={250}>
              ER?
            </Slam>
          </>
        )}
      </Copy>
      {f >= stamp ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 1010,
            textAlign: "center",
            fontWeight: 900,
          }}
        >
          <Stamp f={f} on={stamp}>
            VERSCHOLLEN
          </Stamp>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
