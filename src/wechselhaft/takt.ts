/** Bassschläge des Liedes in Sekunden [Zeit, Stärke] und daraus abgeleitete Bewegung */
const BASS: [number, number][] = [[0.13, 0.55], [0.4, 0.6], [0.73, 0.7], [0.92, 0.75], [1.27, 1], [2.02, 1], [3.11, 0.4], [3.64, 1], [4.02, 1], [4.92, 0.4], [5.27, 1], [6.93, 0.4], [7.27, 1], [7.65, 0.9], [8.02, 0.9], [9.27, 0.8], [10.02, 0.9], [11.82, 0.4], [12.02, 1], [13.27, 0.8], [14.02, 0.9], [15.27, 0.8], [15.65, 0.8], [16.02, 0.9], [18.02, 0.8], [19.27, 0.9], [19.65, 0.6], [20.02, 0.8]];
export const stoss = (t: number) => { let s = 0; for (const [b, k] of BASS) if (t >= b && t < b + 0.6) s += k * Math.exp(-(t - b) * 8) * Math.min(1, (t - b) / 0.016 + 0.4); return s; };
export const ruettel = (t: number, k: number) => 6 * k * Math.sin(t * 2.3);
