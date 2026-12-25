// Mondphase aus dem Datum, ohne Netz (Meeus, Astronomical Algorithms, Kap. 48). Geprüft in scripts/mond.test.mjs.
export const PHASEN = ['Neumond', 'Zunehmende Sichel', 'Erstes Viertel', 'Zunehmender Mond', 'Vollmond', 'Abnehmender Mond', 'Letztes Viertel', 'Abnehmende Sichel'];

// Winkel zwischen Mond und Sonne in Grad: 0 Neumond, 90 erstes Viertel, 180 Vollmond, 270 letztes Viertel
export function winkel(ms) {
  const T = (ms / 864e5 + 2440587.5 - 2451545) / 36525, s = g => Math.sin(g * Math.PI / 180);
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, L = 134.9633964 + 477198.8675055 * T;
  const e = D + 6.289 * s(L) - 2.1 * s(M) + 1.274 * s(2 * D - L) + .658 * s(2 * D) + .214 * s(2 * L) + .11 * s(D);
  return ((e % 360) + 360) % 360;
}
// Neu-, Halb- und Vollmond gelten an dem Kalendertag, an dem sie eintreten. Die übrigen Tage liegen dazwischen.
const speicher = new Map();
export function phase(datum) {
  if (speicher.has(datum)) return speicher.get(datum);
  const [j, m, t] = datum.split('-').map(Number), a = winkel(+new Date(j, m - 1, t)), b = winkel(+new Date(j, m - 1, t + 1));
  const va = Math.floor(a / 90), vb = Math.floor(b / 90), p = va !== vb ? vb * 2 : va * 2 + 1;
  speicher.set(datum, p); return p;
}
// Kleines Bild der Phase: heller Halbkreis plus Bogen der Lichtgrenze
export function mondbild(p) {
  const w = p * Math.PI / 4, x = Math.cos(w) * 8, rechts = p <= 4, voll = p > 2 && p < 6;
  const hell = p === 0 ? '' : `<path d="M10 2A8 8 0 0 ${rechts ? 1 : 0} 10 18A${Math.abs(x).toFixed(2)} 8 0 0 ${rechts === voll ? 1 : 0} 10 2z" fill="currentColor"/>`;
  return `<svg class="mond" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-opacity=".45"/>${hell}</svg>`;
}
