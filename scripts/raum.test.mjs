import test from 'node:test';
import assert from 'node:assert/strict';
import { zerschneide, baueUm, lies, kurz, fingerabdruck } from '../js/import.js';
import { verborgen, istVerborgen, meistDrin, typischDrin, kandidaten, zaehle, zerlege, baueIndex } from '../js/regeln.js';

const text = 'Ich gehe durch den Wald. Dann passiert etwas Privates. Am Ende sehe ich den See.', a = text.indexOf('Dann'), b = text.indexOf('Am Ende');
const stellen = [[[0, a], [b, text.length]], [[a, b]]];

test('Zerschneiden verliert nichts und lehnt Lücken und Überschneidungen ab', () => {
  assert.deepEqual(zerschneide(text, stellen.map(s => ({ stellen: s }))), ['Ich gehe durch den Wald. \n\nAm Ende sehe ich den See.', 'Dann passiert etwas Privates.']);
  assert.equal(zerschneide(text, [{ stellen: [[0, a]] }, { stellen: [[b, text.length]] }]), null);
  assert.equal(zerschneide(text, [{ stellen: [[0, b]] }, { stellen: [[a, text.length]] }]), null);
  assert.equal(zerschneide(text, [{ stellen: [[0, 999]] }]), null);
  assert.equal(zerschneide(text, [{}]), null);
});

const paket = JSON.stringify({ app: 'gedankenpalast-traeume', motive: [{ name: 'Wald', typ: 'ort' }, { name: 'Privates', typ: 'handlung' }], traeume: [{ datum: '2025-01-02', titel: 'Alt', text, luzid: 'luzid', gefuehle: ['Freude'], links: [{ motiv: 'Wald', stelle: 'Wald' }],
  teile: [{ privat: false, stellen: stellen[0], titel: 'Alt', luzid: 'luzid', links: [{ motiv: 'Wald', stelle: 'Wald' }] }, { privat: true, stellen: stellen[1], titel: 'Privat', luzid: 'luzid', gefuehle: ['Freude'], links: [{ motiv: 'Privates', stelle: '' }] }] }] });
const alt = { id: 'x', art: 'traum', nacht: 'n', titel: 'Alt', text, zeit: '2025-01-02T05:00:00.000Z', luzid: 'nicht', kontrolle: null, gefuehle: ['Freude', 'Angst'], notiz: 'N', deutung: '', links: [{ motiv: 'mWald', status: 'bestaetigt', stelle: 'Wald' }, { motiv: 'mSee', status: 'bestaetigt', stelle: 'See' }, { motiv: 'mHand', status: 'bestaetigt', stelle: '', hand: true }] };

test('Aufteilen behält ID, Eigenes und ergibt auf jedem Gerät dasselbe', () => {
  const t = lies(paket).traeume[0], um = () => baueUm(alt, t, n => 'm' + n, '2025-01-02'), [n, p] = um();
  assert.deepEqual([n, p], um());
  assert.equal(n.id, 'x'); assert.equal(p.id, 'x-2'); assert.equal(n.privat, undefined); assert.equal(p.privat, true);
  assert.deepEqual(n.links.map(l => l.motiv), ['mWald', 'mSee', 'mHand']); assert.deepEqual(p.links.map(l => l.motiv), ['mPrivates']);
  assert.equal(n.luzid, 'nicht'); assert.deepEqual(n.gefuehle, ['Angst']); assert.deepEqual(p.gefuehle, ['Freude', 'Angst']);
  assert.equal(n.notiz, 'N'); assert.equal(p.notiz, ''); assert.equal(n.aus, kurz(fingerabdruck('2025-01-02', text)));
  assert.deepEqual(baueUm(alt, { ...t, text: text + ' \n' }, n => 'm' + n, '2025-01-02').map(x => x.text), [n.text, p.text]);
  assert.equal(baueUm({ ...alt, text: text + ' Neu.' }, t, n => 'm' + n, '2025-01-02'), null);
});

test('Motive nur aus verborgenen Träumen bleiben draußen unsichtbar', () => {
  const m = new Map(['a', 'b', 'c', 'o'].map(id => [id, { id, ober: id === 'b' ? 'o' : null }])), l = (...x) => x.map(motiv => ({ motiv, status: 'bestaetigt' }));
  assert.deepEqual([...verborgen([{ privat: true, links: l('a', 'c', 'o') }, { links: l('b', 'c') }], m)], ['a']);
});

test('Privater Raum verbirgt alle seine Träume, auch über Unterbegriffe', () => {
  const m = new Map([['a', { id: 'a', privat: true }], ['kind', { id: 'kind', ober: 'a' }], ['b', { id: 'b' }]]), t = (...x) => ({ links: x.map(motiv => ({ motiv, status: 'bestaetigt' })) });
  assert.deepEqual([t('a', 'b'), t('kind'), t('b'), { links: [{ motiv: 'a', status: 'verworfen' }] }].map(x => istVerborgen(x, m)), [true, true, false, false]);
  assert.deepEqual([...verborgen([t('a', 'b'), t('b')], m)].sort(), ['a', 'kind']);
});
test('Raumschloss: nur das richtige Passwort passt', async () => {
  const { neuesSchloss, schlossPasst } = await import('../js/krypto.js'), s = await neuesSchloss('1234');
  assert.equal(await schlossPasst(s, '1234'), true); assert.equal(await schlossPasst(s, '1235'), false);
});

test('Muster: was überwiegend verborgen ist, zählt draußen nicht mit', () => {
  const m = new Map([['h', { id: 'h', typ: 'handlung' }], ['p', { id: 'p', typ: 'person' }], ['s', { id: 's', typ: 'symbol' }]]), t = (privat, ...x) => ({ privat, links: x.map(motiv => ({ motiv, status: 'bestaetigt' })) });
  const l = [t(true, 'h', 'p'), t(true, 'h', 'p'), t(true, 's'), t(false, 'h', 'p', 's'), t(false, 's')], aus = meistDrin(l, m);
  assert.deepEqual([...aus], ['h']); assert.deepEqual([...zaehle(l.filter(x => !x.privat), m, false, aus).einzeln.keys()].sort(), ['p', 's']);
  const offen = Array.from({ length: 10 }, (_, k) => zerlege(k < 3 ? 'Da war ein Kolibri und eine Laterne.' : 'Da war eine Laterne.')), drin = ['Hier ein Kolibri.', 'Der Kolibri bei der Laterne.', 'Nur Regen.'].map(zerlege);
  const k = kandidaten(offen.map(tokens => ({ tokens })), baueIndex([]), 3, typischDrin(drin, offen)).map(x => x.roh); assert.deepEqual(k, ['Laterne']);
});
