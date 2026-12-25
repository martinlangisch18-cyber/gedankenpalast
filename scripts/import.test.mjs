import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../js/import.js';
const kurz = r => r.traeume.map(t => [t.datum, t.titel, t.text]);
test('Text mit verschiedenen Datumszeilen', () => {
  const r = I.lies('Mein Traumtagebuch\n\n25.12.2025\nIch flog.\n\nDann fiel ich.\n\n## Montag, 3. März 2025 – Der See\nWasser.\n\n2024-01-05: Ich war in der Schule und rannte sehr lange durch die Flure, bis es dunkel wurde.\n');
  assert.deepEqual(kurz(r), [['2025-12-25', '', 'Ich flog.\n\nDann fiel ich.'], ['2025-03-03', 'Der See', 'Wasser.'], ['2024-01-05', '', 'Ich war in der Schule und rannte sehr lange durch die Flure, bis es dunkel wurde.']]);
  assert.equal(r.vorspann, 'Mein Traumtagebuch');
});
test('CSV mit Umbruch, Anführungszeichen, luzid und Schlagworten', () => {
  const r = I.lies('Datum;Titel;Text;Luzid;Tags;Bewertung\n01.02.2025;"Der ""Turm""";"Zeile 1\nZeile 2; mehr";ja;Turm, Mara;5\n02.02.2025;;Kurz;nein;;3\n');
  assert.deepEqual(kurz(r), [['2025-02-01', 'Der "Turm"', 'Zeile 1\nZeile 2; mehr'], ['2025-02-02', '', 'Kurz']]);
  assert.deepEqual(r.traeume.map(t => t.luzid), ['luzid', 'nicht']); assert.equal(r.traeume[0].notiz, 'Schlagworte: Turm, Mara'); assert.deepEqual(r.ignoriert, ['Bewertung']);
});
test('JSON verschachtelt, Zeitstempel, abends zählt die nächste Nacht', () => {
  const r = I.lies(JSON.stringify({ version: 2, data: { dreams: [{ id: 1, title: 'A', content: 'Traum eins', date: '2025-05-01 23:30', isLucid: true, tags: [{ name: 'x' }] }, { id: 2, title: 'B', content: 'Traum zwei', date: '2025-05-03' }], settings: [{ name: 'dark' }] } }));
  assert.deepEqual(kurz(r), [['2025-05-02', 'A', 'Traum eins'], ['2025-05-03', 'B', 'Traum zwei']]); assert.equal(r.traeume[0].luzid, 'luzid');
  assert.equal(I.liesDatum(String(new Date(2025, 4, 1, 7).getTime())).datum, '2025-05-01');
});
test('Schrägstrich-Daten: erkannt oder als unklar gemeldet', () => {
  assert.equal(I.lies('12/25/2024\nHallo').traeume[0].datum, '2024-12-25'); assert.equal(I.lies('25/12/2024\nHallo').traeume[0].datum, '2024-12-25');
  const r = I.lies('03/04/2024\nHallo'); assert.ok(r.unklar); assert.equal(r.traeume[0].datum, '2024-04-03'); assert.equal(I.lies('03/04/2024\nHallo', true).traeume[0].datum, '2024-03-04');
});
test('Ohne Datum, Kommatext ist kein CSV, ungültiges Datum', () => {
  assert.deepEqual(I.lies('Erster Traum, mit Komma\n---\nZweiter, auch').traeume.map(t => [t.datum, t.text]), [[null, 'Erster Traum, mit Komma'], [null, 'Zweiter, auch']]);
  assert.equal(I.liesDatum('31.02.2025'), null); assert.equal(I.liesDatum('Ich war am 3.4.2025 dort'), null);
});
test('Dateien: Windows-1252, ZIP und eigene Sicherung', () => {
  assert.equal(I.dekodiere(new Uint8Array([0x42, 0x72, 0xfc, 0x63, 0x6b, 0x65]).buffer), 'Brücke');
  assert.throws(() => I.dekodiere(new Uint8Array([0x50, 0x4b, 3, 4]).buffer)); assert.throws(() => I.lies('{"app":"gedankenpalast"}'));
});

test('Vorbereitetes Paket: Motive, Verknüpfungen und Reihenfolge bleiben', () => {
  const r = I.lies(JSON.stringify({ app: 'gedankenpalast-traeume', motive: [{ name: 'Wasser', typ: 'symbol' }, { name: 'See', typ: 'ort', ober: 'Wasser', varianten: ['Weiher'] }],
    traeume: [{ datum: '2025-01-02', titel: 'A', text: 'Am Weiher.', luzid: 'luzid', kontrolle: 'viel', gefuehle: ['Ruhe'], links: [{ motiv: 'See', stelle: 'Weiher' }, { motiv: 'Fehlt' }] }, { datum: '2025-01-02', text: 'Zwei', luzid: 'quatsch' }, { datum: '2025-01-03', text: '' }] }));
  assert.equal(r.traeume.length, 2); assert.equal(r.leer, 1); assert.deepEqual(r.traeume[0].links, [{ motiv: 'See', stelle: 'Weiher' }]);
  assert.equal(r.traeume[1].luzid, 'unklar'); assert.ok(r.traeume[0].zeit < r.traeume[1].zeit);
  let k = 0; const m = I.legeMotiveAn(r.motive, [{ id: 'alt', name: 'wasser', pos: 4 }], () => 'n' + ++k, 'x');
  assert.equal(m.neu.length, 1); assert.equal(m.neu[0].ober, 'alt'); assert.equal(m.neu[0].pos, 5); assert.equal(m.id.get('Wasser'), 'alt');
});

test('Ergänzen: nur Fehlendes kommt dazu, Eigenes und Verworfenes bleibt', () => {
  const alt = { id: 't', titel: 'Meiner', luzid: 'nicht', kontrolle: null, gefuehle: ['Wut'], links: [{ motiv: 'a', status: 'verworfen', stelle: '' }] }, id = n => ({ A: 'a', B: 'b' })[n];
  const neu = { titel: 'Anderer', luzid: 'luzid', kontrolle: 'viel', gefuehle: ['Wut', 'Neid'], links: [{ motiv: 'A', stelle: 'x' }, { motiv: 'B', stelle: '' }] }, r = I.ergaenze(alt, neu, id);
  assert.equal(r.titel, 'Meiner'); assert.equal(r.luzid, 'nicht'); assert.equal(r.kontrolle, null); assert.deepEqual(r.gefuehle, ['Wut', 'Neid']);
  assert.deepEqual(r.links.map(l => [l.motiv, l.status]), [['a', 'verworfen'], ['b', 'bestaetigt']]); assert.equal(I.ergaenze(r, neu, id), null);
});
