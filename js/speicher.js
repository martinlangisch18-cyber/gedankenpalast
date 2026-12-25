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
