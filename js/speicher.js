// Ablage in IndexedDB. Dort liegen nur verschlüsselte Datensätze und der Kopf mit den verpackten Schlüsseln.
import { verschluessle, entschluessle, b64, un64 } from './krypto.js';
let db;
const warte = r => new Promise((ok, nein) => { r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
async function oeffneDb() {
  if (db) return db;
  const r = indexedDB.open('gedankenpalast', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kopf'); r.result.createObjectStore('daten', { keyPath: 'id' }); };
  db = await warte(r);
  db.onclose = db.onversionchange = () => { try { db?.close(); } catch {} db = null; };
  return db;
}
async function schreibe(stores, tu) {
  const d = await oeffneDb(), tx = d.transaction(stores, 'readwrite');
  const fertig = new Promise((ok, nein) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => nein(tx.error || new Error('Speichern abgebrochen')); });
  tu(tx);
  return fertig;
}
export const kopfLesen = async () => warte((await oeffneDb()).transaction('kopf').objectStore('kopf').get('kopf'));
export const kopfSchreiben = kopf => schreibe(['kopf'], tx => tx.objectStore('kopf').put(kopf, 'kopf'));
const alleRoh = async () => warte((await oeffneDb()).transaction('daten').objectStore('daten').getAll());

export async function ladeAlle(key) {
  const aus = [], kaputt = [];
  await Promise.all((await alleRoh()).map(async s => { try { aus.push(await entschluessle(key, s)); } catch { kaputt.push(s.id); } }));
  return { objekte: aus, kaputt };
}
// Mehrere Änderungen landen gemeinsam oder gar nicht.
export async function speichere(key, objekte, loeschen = []) {
  const s = await Promise.all(objekte.map(o => verschluessle(key, o.id, o)));
  return schreibe(['daten'], tx => { const st = tx.objectStore('daten'); s.forEach(x => st.put(x)); loeschen.forEach(id => st.delete(id)); });
}
export const leere = () => schreibe(['kopf', 'daten'], tx => { tx.objectStore('kopf').clear(); tx.objectStore('daten').clear(); });

export async function sicherung() {
  const kopf = await kopfLesen(), daten = await alleRoh();
  return JSON.stringify({ app: 'gedankenpalast', version: 1, erstellt: new Date().toISOString(), kopf, daten: daten.map(s => ({ id: s.id, iv: b64(s.iv), ct: b64(s.ct) })) });
}
export function liesSicherung(text) {
  let d; try { d = JSON.parse(text); } catch {}
  if (d?.app !== 'gedankenpalast' || d.version !== 1 || !d.kopf || !Array.isArray(d.daten)) throw new Error('Das ist keine Sicherung aus dem Gedankenpalast.');
  return { kopf: d.kopf, daten: d.daten.map(s => ({ id: String(s.id), iv: un64(s.iv), ct: un64(s.ct).buffer })) };
}
// Neues Gerät: Sicherung samt Kopf übernehmen
export const spieleEin = s => schreibe(['kopf', 'daten'], tx => {
  tx.objectStore('kopf').put(s.kopf, 'kopf'); const st = tx.objectStore('daten'); st.clear(); s.daten.forEach(x => st.put(x));
});

// Abgleich: Verbindung und gemeinsamer Stand, ebenfalls verschlüsselt. Fächer ohne Eintrag werden entfernt.
export async function abgleichLesen(key) {
  const st = (await oeffneDb()).transaction('kopf').objectStore('kopf'), [namen, werte] = await Promise.all([warte(st.getAllKeys()), warte(st.getAll())]);
  const roh = namen.map((n, k) => [n, werte[k]]).filter(([n]) => String(n).startsWith('abgleich')), haupt = roh.find(([n]) => n === 'abgleich');
  if (!haupt) return null;
  const z = await entschluessle(key, haupt[1]); z.basis = new Map();
  for (const [n, w] of roh) if (n !== 'abgleich') try { for (const o of await entschluessle(key, w)) z.basis.set(o.id, o); } catch { delete z.shas[n.slice(9)]; z.head = ''; }
  return z;
}
export async function abgleichSchreiben(key, z, faecher, fachVon, objekte = [], loeschen = []) {
  const je = new Map(faecher.map(n => [n, []])); for (const o of z.basis.values()) je.get(fachVon(o.id))?.push(o);
  const { basis, ...haupt } = z, zeilen = await Promise.all([verschluessle(key, 'abgleich', haupt), ...[...je].map(([n, l]) => verschluessle(key, 'abgleich:' + n, l))]), s = await Promise.all(objekte.map(o => verschluessle(key, o.id, o)));
  return schreibe(['kopf', 'daten'], tx => { const k = tx.objectStore('kopf'), d = tx.objectStore('daten'); zeilen.forEach(x => k.put(x, x.id)); s.forEach(x => d.put(x)); loeschen.forEach(id => d.delete(id)); });
}
export const abgleichWeg = () => schreibe(['kopf'], tx => tx.objectStore('kopf').delete(IDBKeyRange.bound('abgleich', 'abgleich\uffff')));
