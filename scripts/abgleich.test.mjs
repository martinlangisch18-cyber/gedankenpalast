import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/abgleich.js';
import * as K from '../js/krypto.js';
import { falschesGithub } from './falsches-github.mjs';
const { key, kopf } = await K.neuerTresor('geheimes-wort');
const T = (id, text, x = {}) => ({ id, art: 'traum', nacht: 'n1', titel: '', text, gefuehle: [], notiz: '', links: [], ...x });
const N = (id, datum, x = {}) => ({ id, art: 'nacht', datum, versuche: [], ohne: false, schlaf: null, ...x });
const M = (id, name, x = {}) => ({ id, art: 'motiv', typ: 'ort', name, varianten: [], ober: null, ...x });
class Geraet {
  constructor(l = []) { this.d = new Map(l.map(o => [o.id, o])); this.z = A.neuerZustand('a/b', 'github_pat_' + 'x'.repeat(30)); }
  setze(o) { this.d.set(o.id, o); return this; }
  verbinde(k = key) { return A.verbinde(this.z, k, kopf); }
  ab() { return A.gleicheAb(this.z, key, { kopf: () => kopf, merke: async () => {}, uebernimm: async (n, _, basis) => { const s = A.fuehreZusammen(basis, this.d, n.basis); this.d = new Map(s); return s; } }); }
}
const wie = g => JSON.stringify([...g.d.values()].sort((a, b) => a.id < b.id ? -1 : 1));
async function paar(l) { const gh = falschesGithub(); globalThis.fetch = gh.fetch; const a = new Geraet(l), b = new Geraet(); await a.verbinde(); await a.ab(); await b.verbinde(); await b.ab(); assert.equal(b.d.size, a.d.size); return { a, b, g: gh.g }; }
const alles = async (...g) => { for (let k = 0; k < 2; k++) for (const x of g) await x.ab(); };

test('Neues, Geändertes und Gelöschtes wandert in beide Richtungen', async () => {
  const { a, b } = await paar([N('n1', '2026-01-01'), T('t1', 'eins'), T('t2', 'zwei'), T('t3', 'drei')]);
  a.setze(T('t4', 'vier')); a.d.delete('t2'); b.setze(T('t1', 'eins und mehr')); await alles(a, b);
  assert.equal(wie(a), wie(b)); assert.deepEqual([...a.d.keys()].sort(), ['n1', 't1', 't3', 't4']); assert.equal(a.d.get('t1').text, 'eins und mehr');
});
test('Im Speicher liegt kein Klartext, ohne Änderung wird nichts hochgeladen', async () => {
  const { a, g } = await paar([T('t1', 'GeheimerSatz')]); assert.ok(!JSON.stringify(g.blobs).includes('Geheimer')); assert.ok(!JSON.stringify(g.blobs).includes(btoa('GeheimerSatz').slice(0, 10)));
  g.rufe.length = 0; await a.ab(); assert.deepEqual(g.rufe, ['GET /git/ref/heads/main']);
});
test('Gleicher Traum auf beiden Geräten bearbeitet', async () => {
  const { a, b } = await paar([N('n1', '2026-01-01'), M('m1', 'See'), M('m2', 'Haus'), T('t1', 'kurz', { gefuehle: ['Wut'], links: [{ motiv: 'm1', status: 'bestaetigt' }] })]);
  a.setze({ ...a.d.get('t1'), titel: 'Titel', gefuehle: ['Wut', 'Neid'] }); b.setze({ ...b.d.get('t1'), text: 'kurz und lang', gefuehle: ['Macht'], links: [{ motiv: 'm2', status: 'bestaetigt' }] }); await alles(a, b);
  const t = a.d.get('t1'); assert.equal(wie(a), wie(b)); assert.equal(t.titel, 'Titel'); assert.equal(t.text, 'kurz und lang'); assert.deepEqual(t.gefuehle.sort(), ['Macht', 'Neid']); assert.deepEqual(t.links.map(l => l.motiv), ['m2']);
});
test('Widersprüchliche Texte bleiben beide erhalten', async () => {
  const { a, b } = await paar([T('t1', 'alt')]); a.setze(T('t1', 'Fassung A')); b.setze(T('t1', 'Fassung B')); await alles(a, b);
  assert.equal(wie(a), wie(b)); assert.deepEqual([...a.d.values()].map(t => t.text).sort(), ['Fassung A', 'Fassung B']);
});
test('Bearbeitet schlägt gelöscht', async () => {
  const { a, b } = await paar([T('t1', 'alt'), T('t2', 'x')]); a.d.delete('t1'); b.setze(T('t1', 'neu')); await alles(a, b); assert.equal(a.d.get('t1').text, 'neu'); assert.equal(wie(a), wie(b));
});
test('Gleiche Nacht und gleiches Motiv werden vereint, lose Links verschwinden', async () => {
  const { a, b } = await paar([M('m0', 'Alt')]);
  a.setze(N('n1', '2026-02-02', { ohne: true })).setze(M('m9', 'Zug')).setze(T('a', 'a', { links: [{ motiv: 'm9', status: 'bestaetigt' }, { motiv: 'm0', status: 'bestaetigt' }] }));
  b.setze(N('n0', '2026-02-02', { versuche: [{ technik: 'WILD', zeit: '04:00' }] })).setze(M('m5', 'zug')).setze(T('b', 'b', { nacht: 'n0', links: [{ motiv: 'm5', status: 'bestaetigt' }] })); b.d.delete('m0'); await alles(a, b);
  assert.equal(wie(a), wie(b)); assert.equal(a.d.has('n1'), false); assert.equal(a.d.get('a').nacht, 'n0'); assert.deepEqual(a.d.get('a').links.map(l => l.motiv), ['m5']); assert.equal(a.d.get('n0').ohne, false); assert.equal(a.d.get('n0').versuche.length, 1);
});
test('Gleichzeitiges Hochladen: der Zweite holt erst den neuen Stand', async () => {
  const { a, b, g } = await paar([T('t1', 'x')]); a.setze(T('a', 'von a')); b.setze(T('b', 'von b')); g.dazwischen = () => b.ab(); await a.ab(); await b.ab(); assert.equal(wie(a), wie(b)); assert.equal(a.d.size, 3);
});
test('Abbruch, falscher Schlüssel, fremder und öffentlicher Speicher ändern nichts', async () => {
  const { a, g } = await paar([T('t1', 'x')]), art = x => e => e.art === x; a.setze(T('t2', 'y')); g.aus = true; await assert.rejects(a.ab(), art('offline')); g.aus = false; await a.ab(); assert.equal(a.d.size, 2);
  const c = new Geraet(); await assert.rejects(c.verbinde((await K.neuerTresor('anderes-wort')).key), art('fremd')); g.privat = false; await assert.rejects(c.verbinde(), art('oeffentlich')); c.z.token = 'falsch'; await assert.rejects(c.verbinde(), art('schluessel'));
  g.privat = true; a.setze(T('t3', 'z')); await a.ab(); for (const b in g.blobs) if (g.blobs[b][0] !== '{') g.blobs[b] = 'AAAA.AAAA'; const d = new Geraet([T('q', 'q')]); await d.verbinde(); await assert.rejects(d.ab(), art('kaputt')); assert.equal(d.d.size, 1);
});
test('2500 Einträge, zufällige Änderungen auf drei Geräten laufen zusammen', async () => {
  const { a, b, g } = await paar(Array.from({ length: 2500 }, (_, k) => T('t' + k, 'Text '.repeat(150) + k))), c = new Geraet(); await c.verbinde(); await c.ab(); let s = 5; const z = n => (s = (s * 1103515245 + 12345) % 2147483648) % n;
  for (let r = 0; r < 25; r++) { const x = [a, b, c][z(3)]; for (let k = 0; k < 4; k++) { const id = 't' + z(2500); z(4) ? x.setze({ ...(x.d.get(id) || T(id, 'neu')), titel: 'v' + r + k }) : x.d.delete(id); } if (z(2)) await x.ab(); }
  await alles(a, b, c); assert.equal(wie(a), wie(b)); assert.equal(wie(b), wie(c)); assert.ok(a.d.size > 2400);
});
test('Raumschloss und private Räume wandern mit, ihr Fach ist für ältere Versionen gesperrt', async () => {
  const { a, b, g } = await paar([M('m1', 'See'), T('t1', 'x', { links: [{ motiv: 'm1', status: 'bestaetigt' }] })]);
  a.setze({ id: 'raum', art: 'raum', schloss: { ct: 'A' } }).setze(M('m1', 'See', { privat: true })); b.setze(T('t2', 'y')); await alles(a, b);
  assert.equal(wie(a), wie(b)); assert.equal(b.d.get('raum').schloss.ct, 'A'); assert.equal(b.d.get('m1').privat, true);
  const v = async id => { const n = A.fachVon(id), [iv, ct] = g.blobs[g.trees[g.commits[g.ref].tree][n]].split('.'); return (await K.entschluessle(key, { id: 'abgleich:' + n, iv: K.un64(iv), ct: K.un64(ct) })).v; };
  assert.deepEqual([await v('raum'), await v('m1'), await v('t2')], [2, 2, 1]);
});
