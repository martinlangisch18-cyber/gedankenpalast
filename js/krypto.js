// Verschlüsselung mit dem eingebauten WebCrypto des Browsers. Ein zufälliger Datenschlüssel (AES-GCM 256) verschlüsselt alles,
// er selbst liegt zweimal verpackt daneben: einmal mit dem Passwort, einmal mit dem Wiederherstellungscode.
const RUNDEN = 600_000, te = new TextEncoder(), td = new TextDecoder();
export const b64 = b => { let s = ''; b = new Uint8Array(b); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
export const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const neueId = () => crypto.randomUUID();
const zufall = n => crypto.getRandomValues(new Uint8Array(n));

async function ausGeheimnis(geheim, salz, runden) {
  const k = await crypto.subtle.importKey('raw', te.encode(geheim.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function verpacke(roh, geheim) {
  const salz = zufall(16), iv = zufall(12), k = await ausGeheimnis(geheim, salz, RUNDEN);
  return { salz: b64(salz), iv: b64(iv), runden: RUNDEN, ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, roh)) };
}
async function packeAus(p, geheim) {
  if (!(p?.runden >= 100_000 && p.runden <= 5_000_000)) throw new Error('Ungültige Sicherung');
  const k = await ausGeheimnis(geheim, un64(p.salz), p.runden);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(p.iv) }, k, un64(p.ct)));
}
const schluessel = roh => crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['encrypt', 'decrypt']);

// 26 Zeichen aus 32 ohne I, L, O, U: 130 Bit Zufall
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const neuerCode = () => [...zufall(26)].map(b => ALPHABET[b & 31]).join('').replace(/(.{5})(?=.)/g, '$1-');
const putze = c => c.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');

export async function neuerTresor(passwort) {
  const roh = zufall(32), code = neuerCode();
  const kopf = { version: 1, passwort: await verpacke(roh, passwort), code: await verpacke(roh, putze(code)) };
  return { kopf, code, key: await schluessel(roh) };
}
export async function oeffne(kopf, geheim, art = 'passwort') {
  const roh = await packeAus(kopf[art], art === 'code' ? putze(geheim) : geheim);
  return { roh, key: await schluessel(roh) };
}
// Der Datenschlüssel bleibt gleich, nur die Verpackung wird erneuert.
export const neuesPasswort = async (kopf, roh, passwort) => ({ ...kopf, passwort: await verpacke(roh, passwort) });
export async function neuerWiederherstellungscode(kopf, roh) { const code = neuerCode(); return { code, kopf: { ...kopf, code: await verpacke(roh, putze(code)) } }; }

// Schloss für den verborgenen Raum: prüft nur das Passwort, die Träume verschlüsselt weiter der Datenschlüssel.
export const neuesSchloss = geheim => verpacke(zufall(16), geheim);
export const schlossPasst = (schloss, geheim) => packeAus(schloss, geheim).then(() => true, () => false);
// Die ID ist mitgesichert, ein Datensatz lässt sich also nicht unbemerkt gegen einen anderen tauschen.
export async function verschluessle(key, id, wert) {
  const iv = zufall(12);
  return { id, iv, ct: await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(id) }, key, te.encode(JSON.stringify(wert))) };
}
export async function entschluessle(key, s) {
  return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: s.iv, additionalData: te.encode(s.id) }, key, s.ct)));
}
