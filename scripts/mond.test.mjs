process.env.TZ = 'Europe/Berlin';
import test from 'node:test';
import assert from 'node:assert/strict';
const { phase, mondbild } = await import('../js/mond.js');
test('Bekannte Mondtermine in Mitteleuropa', () => {
  for (const [d, p] of [['2000-01-06', 0], ['2024-01-25', 4], ['2024-04-08', 0], ['2025-03-14', 4], ['2025-03-29', 0], ['2025-09-07', 4], ['2026-08-12', 0], ['2026-08-28', 4]]) assert.equal(phase(d), p, d);
});
test('Phasen laufen in Reihenfolge, Hauptphasen dauern einen Tag', () => {
  let alt = phase('2025-01-01'), haupt = alt % 2 === 0;
  for (let k = 2; k < 1500; k++) {
    const d = new Date(2025, 0, k), s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, p = phase(s);
    assert.ok(p === alt ? !haupt : p === (alt + 1) % 8, s); alt = p; haupt = p % 2 === 0;
  }
});
test('Bild für jede Phase', () => { for (let p = 0; p < 8; p++) assert.ok(!mondbild(p).includes('NaN')); });
