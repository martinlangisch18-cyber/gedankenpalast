import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regeln.js';
import * as K from '../js/krypto.js';

const M = (id, name, x = {}) => ({ id, name, typ: 'symbol', varianten: [], ober: null, seit: '2026', rueckwirkend: true, ...x });
const map = l => new Map(l.map(m => [m.id, m]));
const T = (id, text, x = {}) => ({ id, text, zeit: '2026-05-01', links: [], ...x });
const bestaetige = (t, ix) => ({ ...t, links: [...new Set(R.finde(R.zerlege(t.text), ix).map(f => f.id))].map(motiv => ({ motiv, status: 'bestaetigt' })) });
const kurz = (text, motive) => R.finde(R.zerlege(text), R.baueIndex(motive)).map(f => f.id + (f.unsicher ? '?' : ''));

test('Testfall aus dem Briefing: See, See, Brücke / See / Seele', () => {
  const mo = [M('s', 'See'), M('b', 'Brücke')], ix = R.baueIndex(mo);
  const z = R.zaehle([T(1, 'See, See, Brücke'), T(2, 'See'), T(3, 'Seele')].map(t => bestaetige(t, ix)), map(mo));
  assert.equal(z.einzeln.get('s'), 2);
  assert.deepEqual([...z.paare], [['b|s', 1]]);
});
test('Phrasen vor Einzelwörtern', () => assert.deepEqual(kurz('Ich war in der alten Wohnung.', [M('w', 'Wohnung'), M('a', 'Alte Wohnung', { varianten: ['alten Wohnung'] })]), ['a']));
test('Verneinung und Kleinschreibung sind unsicher, neuer Satz hebt auf', () => {
  const mo = [M('w', 'Wasser'), M('g', 'Weg')];
  assert.deepEqual(kurz('Da war kein Wasser.', mo), ['w?']);
  assert.deepEqual(kurz('Nein, das nicht. Wasser überall.', mo), ['w']);
  assert.deepEqual(kurz('Er lief weg.', mo), ['g?']);
  assert.deepEqual(kurz('Ich sehe dich.', [M('s', 'See')]), []);
  assert.deepEqual(kurz('Ich wollte weglaufen.', [M('l', 'Weglaufen', { typ: 'handlung' })]), ['l']);
});
test('Zerlegte Umlaute werden gefunden, Position bleibt im Original', () => {
  const text = 'Die Bru\u0308cke', f = R.finde(R.zerlege(text), R.baueIndex([M('b', 'Brücke')]));
  assert.equal(text.slice(f[0].von, f[0].bis), 'Bru\u0308cke');
});
test('Oberbegriffe zählen je Traum einmal, Eltern und Kind sind kein Paar', () => {
  const mo = map([M('w', 'Wasser'), M('s', 'See', { ober: 'w' }), M('f', 'Fluss', { ober: 'w' })]);
  const t = [T(1, '', { links: ['w', 's', 'f'].map(motiv => ({ motiv, status: 'bestaetigt' })) })];
  assert.deepEqual([...R.zaehle(t, mo).paare.keys()], ['f|s']);
  assert.deepEqual([...R.zaehle(t, mo, true).einzeln], [['w', 1]]);
});
test('Kreis bei Oberbegriffen hängt nicht', () => { const mo = map([M('a', 'A', { ober: 'b' }), M('b', 'B', { ober: 'a' })]); R.wurzel('a', mo); assert.equal(R.mitOber(['a'], mo).size, 2); });
test('Vorschläge: rückwirkend nur auf Wunsch, Verworfenes bleibt weg', () => {
  const m = M('s', 'See', { seit: '2026-06-01', rueckwirkend: false }), f = R.finde(R.zerlege('See'), R.baueIndex([m]));
  assert.equal(R.vorschlaege(T(1, 'See'), f, map([m])).length, 0);
  assert.equal(R.vorschlaege(T(1, 'See'), f, map([{ ...m, rueckwirkend: true }])).length, 1);
  assert.equal(R.vorschlaege(T(1, 'See', { zeit: '2026-07-01', links: [{ motiv: 's', status: 'verworfen' }] }), f, map([m])).length, 0);
});
test('Textänderung entfernt Fundstellen, von Hand Zugeordnetes bleibt', () => {
  const t = T(1, 'Wald', { links: [{ motiv: 's', status: 'bestaetigt' }, { motiv: 'p', status: 'bestaetigt', hand: true }] });
  assert.deepEqual(R.pflegeLinks(t, [], R.zerlege(t.text)).map(l => l.motiv), ['p']);
  const u = T(2, 'Meine Seele', { links: [{ motiv: 's', status: 'bestaetigt', stelle: 'See' }] });
  assert.equal(R.pflegeLinks(u, [], R.zerlege(u.text)).length, 0);
  assert.equal(R.pflegeLinks(u, [], R.zerlege('Der See')).length, 1);
});
test('Zusammenführen zählt doppelte Träume einmal', () => {
  const mo = map([M('a', 'Alte Wohnung'), M('b', 'Frühere Wohnung'), M('k', 'Kinderzimmer', { ober: 'b' })]);
  const l = (...i) => i.map(motiv => ({ motiv, status: 'bestaetigt' }));
  const r = R.fuehreZusammen('b', 'a', [T(1, '', { links: l('a', 'b') }), T(2, '', { links: l('b') })], mo);
  const neu = map([...r.motive]);
  assert.equal(R.zaehle(r.traeume, neu).einzeln.get('a'), 2);
  assert.deepEqual(neu.get('a').varianten, ['Frühere Wohnung']);
  assert.equal(neu.get('k').ober, 'a');
});
test('Luzidität: Unbekanntes steht getrennt', () => {
  const r = R.luzidVergleich([{ luzid: 'luzid', x: 1 }, { luzid: 'nicht', x: 1 }, { luzid: 'unklar', x: 1 }, { luzid: 'nicht' }], t => t.x);
  assert.deepEqual(r, { mit: { luzid: 1, bekannt: 2, unbekannt: 1 }, ohne: { luzid: 0, bekannt: 1, unbekannt: 0 } });
});
test('Regal: Pfad verengt, Bretter zeigen den Rest', () => {
  const mo = map([M('a', 'Alte Wohnung'), M('l', 'Weglaufen'), M('w', 'Wasser')]);
  const l = (...i) => i.map(motiv => ({ motiv, status: 'bestaetigt' }));
  const t = [T(1, '', { links: l('a', 'l') }), T(2, '', { links: l('a', 'l', 'w') }), T(3, '', { links: l('a') }), T(4, '', { links: l('w') })];
  const r = R.bretter(t, ['m:a'], x => R.merkmale(x, mo), mo);
  assert.deepEqual(r.bretter.map(b => [b.k, b.traeume.length]), [['m:l', 2], ['m:w', 1]]);
  assert.deepEqual(r.rest.map(x => x.id), [3]);
});
test('Suche: ganze Wörter, Phrase, Wortanfang auf Wunsch', () => {
  const s = (f, t, a) => !!R.suchfunktion(f, a)(R.zerlege(t));
  assert.ok(!s('See', 'Meine Seele')); assert.ok(s('See', 'Meine Seele', true));
  assert.ok(s('„alte wohnung“', 'die Alte Wohnung')); assert.ok(!s('"alte wohnung"', 'Wohnung, alte'));
});
test('Nacht: abends zählt der nächste Tag, auch am Jahresende', () => {
  assert.equal(R.nachtDatum(new Date(2026, 11, 31, 23, 50)), '2027-01-01');
  assert.equal(R.nachtDatum(new Date(2026, 11, 31, 4)), '2026-12-31');
});
test('Tresor: Passwort, Code, neues Passwort, falsches Passwort, vertauschte Datensätze', async () => {
  const t = await K.neuerTresor('ein langes Passwort'), s = await K.verschluessle(t.key, 'x', { id: 'x', text: 'Größe' });
  const { key, roh } = await K.oeffne(t.kopf, 'ein langes Passwort');
  assert.equal((await K.entschluessle(key, s)).text, 'Größe');
  assert.equal((await K.entschluessle((await K.oeffne(t.kopf, t.code.toLowerCase().replaceAll('-', ' '), 'code')).key, s)).text, 'Größe');
  const neu = await K.neuesPasswort(t.kopf, roh, 'anderes Passwort');
  await assert.rejects(K.oeffne(neu, 'ein langes Passwort'));
  await K.oeffne(neu, 'anderes Passwort');
  await assert.rejects(K.entschluessle(key, { ...s, id: 'y' }));
});
