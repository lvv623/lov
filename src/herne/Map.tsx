import map from "./map.json";
import { FONT } from "../layout";

const RED = "#ff1526";
const X = 0.6225;
const CITIES: [string, number, number][] = [
  ["Bochum", 7.216, 51.482],
  ["Recklinghausen", 7.197, 51.614],
  ["Gelsenkirchen", 7.096, 51.518],
  ["Castrop-Rauxel", 7.311, 51.549],
  ["Dortmund", 7.465, 51.514],
  ["Essen", 7.012, 51.456],
];
export type View = { lon: number; lat: number; w: number };
export const mix = (a: View, b: View, k: number): View => {
  // Zoom exponentiell, Mittelpunkt läuft mit dem Zoom mit
  const w = a.w * (b.w / a.w) ** k;
  const m = a.w === b.w ? k : (a.w - w) / (a.w - b.w);
  return {
    w,
    lon: a.lon + (b.lon - a.lon) * m,
    lat: a.lat + (b.lat - a.lat) * m,
  };
};
export const GERMANY: View = { lon: 10.4, lat: 51, w: 7.4 };
export const RUHR: View = { lon: 7.2, lat: 51.5, w: 0.9 };
export const HERNE: View = { lon: 7.219, lat: 51.531, w: 0.135 };

/** Dunkle Karte mit echten Grenzen, w = sichtbare Breite */
export const DarkMap: React.FC<{
  v: View;
  beat: number;
  glow?: number;
  pin?: { lon: number; lat: number; label: string; on: number };
}> = ({ v, beat, glow = 1, pin }) => {
  const h = (v.w * 16) / 9;
  const px = v.w / 1080;
  const x0 = v.lon * X - v.w / 2,
    y0 = -v.lat - h * 0.52;
  const near = Math.min(1, Math.max(0, (1.6 - v.w) / 0.8));
  const at = (lon: number, lat: number): [number, number] => [
    (lon * X - x0) / px,
    (-lat - y0) / px,
  ];
  const step = 10 ** Math.floor(Math.log10(v.w)) / 2;
  const grid = Array.from({ length: 50 }, (_, i) => i);
  const [cx, cy] = at(7.219, 51.533);
  const P = pin ? at(pin.lon, pin.lat) : [0, 0];
  return (
    <svg
      viewBox="0 0 1080 1920"
      width={1080}
      height={1920}
      style={{ position: "absolute", fontFamily: FONT }}
    >
      <rect width={1080} height={1920} fill="#08080b" />
      {grid.map((i) => {
        const gx = (Math.ceil(x0 / step) * step + i * step - x0) / px,
          gy = (Math.ceil(y0 / step) * step + i * step - y0) / px;
        return (
          <path
            key={i}
            d={`M${gx} 0V1920M0 ${gy}H1080`}
            stroke="#ffffff"
            strokeOpacity={0.05}
            strokeWidth={2}
          />
        );
      })}
      <g transform={`scale(${1 / px}) translate(${-x0} ${-y0})`}>
        {map.states.map((d, i) => (
          <polygon
            key={i}
            points={d}
            fill="#17171d"
            stroke="#62626e"
            strokeWidth={px * 2.5}
          />
        ))}
        <g opacity={near}>
          {map.districts.map((d, i) => (
            <polygon
              key={i}
              points={d}
              fill="#1d1d24"
              stroke="#55555f"
              strokeWidth={px * 2.5}
            />
          ))}
        </g>
        <polygon
          points={map.herne}
          fill={RED}
          fillOpacity={(0.32 + beat * 0.3) * glow}
          stroke={RED}
          strokeWidth={px * (5 + beat * 5)}
          strokeLinejoin="round"
        />
      </g>
      {v.w < 1
        ? CITIES.map(([name, lon, lat]) => {
            const [x, y] = at(lon, lat);
            return (
              <g key={name} opacity={Math.min(1, (1 - v.w) * 4)}>
                <circle cx={x} cy={y} r={7} fill="#9a9aa6" />
                <text
                  x={x}
                  y={y + 44}
                  textAnchor="middle"
                  fontSize={34}
                  fontWeight={700}
                  fill="#9a9aa6"
                >
                  {name}
                </text>
              </g>
            );
          })
        : null}
      {v.w > 0.25 ? (
        <g stroke={RED} fill="none" strokeWidth={5}>
          <circle cx={cx} cy={cy} r={60 + beat * 25} />
          <circle cx={cx} cy={cy} r={110 + beat * 40} strokeOpacity={0.4} />
          <path
            d={`M${cx - 200} ${cy}h130M${cx + 70} ${cy}h130M${cx} ${cy - 200}v130M${cx} ${cy + 70}v130`}
          />
        </g>
      ) : null}
      {pin && pin.on > 0 ? (
        <g
          transform={`translate(${P[0]} ${P[1] - (1 - pin.on) * 500})`}
          opacity={pin.on}
        >
          <circle
            r={26 + beat * 50}
            fill="none"
            stroke={RED}
            strokeWidth={6}
            opacity={1 - beat * 0.6}
          />
          <path
            d="M0 0C-16-46-62-72-62-122a62 62 0 0 1 124 0C62-72 16-46 0 0Z"
            fill="white"
          />
          <circle cy={-122} r={25} fill={RED} />
          <text
            y={84}
            textAnchor="middle"
            fill="white"
            fontSize={56}
            fontWeight={900}
            stroke="black"
            strokeWidth={14}
            paintOrder="stroke"
          >
            {pin.label}
          </text>
        </g>
      ) : null}
    </svg>
  );
};
