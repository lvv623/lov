export const hex = (b, trenn = "") => Array.from(b, (x) => x.toString(16).padStart(2, "0").toUpperCase()).join(trenn);
export function bytes(s) {
  const t = String(s).replace(/[\s,]/g, "");
  if (t.length % 2 || /[^0-9a-f]/i.test(t)) throw new Error("Ungültige Hex-Daten");
  return Uint8Array.from({ length: t.length / 2 }, (_, i) => parseInt(t.slice(i * 2, i * 2 + 2), 16));
}
export const adr = (n, stellen = 2) => "0x" + n.toString(16).toUpperCase().padStart(stellen, "0");
export const gleich = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
export async function sha256(b) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", b))).toLowerCase();
}
