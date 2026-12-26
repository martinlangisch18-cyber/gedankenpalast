// Abgleich zwischen eigenen Geräten über ein privates GitHub-Repository. Dorthin gehen nur verschlüsselte Pakete.
// Jedes Gerät merkt sich den zuletzt gemeinsamen Stand (Basis). So ist klar, wer was geändert oder gelöscht hat.
import { verschluessle, entschluessle, b64, un64, neueId } from './krypto.js';
import { wort } from './regeln.js';

/* ---------- Vergleichen und Zusammenführen ---------- */
const kanon = v => Array.isArray(v) ? '[' + v.map(x => kanon(x ?? null)).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + kanon(v[k])).join() + '}' : JSON.stringify(v ?? null);
const gemerkt = new WeakMap();
const form = o => { if (!o) return ''; let x = gemerkt.get(o); if (!x) gemerkt.set(o, x = kanon(o)); return x; };
export const gleich = (a, b) => a === b || form(a) === form(b);
const wertGleich = (a, b) => a === b || kanon(a) === kanon(b);

const liste = (b = [], l = [], r = [], schluessel = kanon) => {
  const m = x => new Map(x.map(e => [schluessel(e), e])), B = m(b), L = m(l), R = m(r), aus = [];
  for (const k of new Set([...L.keys(), ...R.keys()])) {
    if (B.has(k) && (!L.has(k) || !R.has(k))) continue; // auf einer Seite entfernt
    aus.push(!L.has(k) || (R.has(k) && B.has(k) && wertGleich(L.get(k), B.get(k))) ? R.get(k) : L.get(k));
  }
  return aus;
};
const beide = (l, r) => !l || r?.includes(l) ? r : !r || l.includes(r) ? l : l + '\n\n' + r;
// Beide Seiten haben denselben Eintrag geändert. Widersprechen sich zwei Texte, bleibt der zweite als eigener Traum erhalten.
function vermische(b, l, r) {
  const o = {}; let kopie = null; b ||= {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    if (wertGleich(l[k], r[k]) || wertGleich(r[k], b[k])) o[k] = l[k];
    else if (wertGleich(l[k], b[k])) o[k] = r[k];
    else if (k === 'text') { if (l.text.includes(r.text)) o.text = l.text; else if (r.text.includes(l.text)) o.text = r.text; else { o.text = l.text; kopie = { ...r, id: neueId(), titel: (r.titel || 'Traum') + ' (andere Fassung)' }; } }
    else if (k === 'notiz' || k === 'deutung') o[k] = beide(l[k], r[k]);
    else if (k === 'links') o[k] = liste(b[k], l[k], r[k], x => x.motiv);
    else if (k === 'gefuehle' || k === 'varianten' || k === 'versuche') o[k] = liste(b[k], l[k], r[k]);
    else if (k === 'geaendert') o[k] = [l[k], r[k]].filter(Boolean).sort().at(-1);
    else if (k === 'ohne') o[k] = l[k] && r[k];
    else o[k] = l[k];
  }
  return [o, kopie];
}
export function fuehreZusammen(basis, lokal, fern) {
  const aus = new Map();
  for (const id of new Set([...lokal.keys(), ...fern.keys()])) {
    const b = basis.get(id), l = lokal.get(id), r = fern.get(id);
    if (l && r) {
      if (gleich(l, r) || gleich(r, b)) aus.set(id, l);
      else if (gleich(l, b)) aus.set(id, r);
      else { const [o, k] = vermische(b, l, r); aus.set(id, o); if (k) aus.set(k.id, k); }
    } else { const x = l || r; if (!b || !gleich(x, b)) aus.set(id, x); } // sonst drüben gelöscht. Geändert schlägt gelöscht.
  }
  return ordne(aus);
}
// Gleiche Nacht oder gleiches Motiv auf zwei Geräten angelegt: die kleinere ID gilt, damit alle Geräte gleich entscheiden.
function ordne(m) {
  const um = new Map(), erste = new Map();
  for (const o of [...m.values()].filter(o => o.art === 'nacht' || o.art === 'motiv').sort((a, b) => a.id < b.id ? -1 : 1)) {
    const k = o.art + (o.art === 'nacht' ? o.datum : wort(o.name)), a = m.get(erste.get(k));
    if (!a) { erste.set(k, o.id); continue; }
    um.set(o.id, a.id); m.delete(o.id);
    m.set(a.id, o.art === 'nacht' ? { ...a, versuche: liste([], a.versuche, o.versuche), ohne: a.ohne && o.ohne, schlaf: a.schlaf ?? o.schlaf }
      : { ...a, varianten: liste([], a.varianten, o.varianten), zeichen: a.zeichen || o.zeichen, favorit: a.favorit || o.favorit, privat: a.privat || o.privat, ober: a.ober || o.ober });
  }
  for (const o of m.values()) {
    if (o.art === 'motiv' && o.ober) { const z = um.get(o.ober) || o.ober, ober = z !== o.id && m.has(z) ? z : null; if (ober !== o.ober) m.set(o.id, { ...o, ober }); }
    if (o.art !== 'traum') continue;
    const nacht = um.get(o.nacht) || o.nacht;
    if (nacht === o.nacht && o.links.every(l => m.has(l.motiv))) continue;
    const links = new Map();
    for (const l of o.links) { const z = um.get(l.motiv) || l.motiv; if (m.has(z) && links.get(z)?.status !== 'bestaetigt') links.set(z, z === l.motiv ? l : { ...l, motiv: z }); }
    m.set(o.id, { ...o, nacht, links: [...links.values()] });
  }
  return m;
}

/* ---------- GitHub ---------- */
export class AbgleichFehler extends Error { constructor(art) { super(art); this.art = art; } }
const FACH = /^b[0-3][0-9a-f]\.txt$/;
export const fachVon = id => { let x = 7; for (const c of id) x = (x * 31 + c.charCodeAt(0)) >>> 0; return 'b' + (x % 64).toString(16).padStart(2, '0') + '.txt'; };

async function ruf(z, weg, { m = 'GET', daten, roh, erlaubt = [] } = {}) {
  let a;
  try { a = await fetch(`https://api.github.com/repos/${z.repo}${weg}`, { method: m, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(60_000), headers: { Authorization: 'Bearer ' + z.token, Accept: roh ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' }, ...(daten && { body: JSON.stringify(daten) }) }); }
  catch { throw new AbgleichFehler('offline'); }
  if (erlaubt.includes(a.status)) return { code: a.status };
  if (!a.ok) throw new AbgleichFehler(a.status === 401 ? 'schluessel' : a.status === 429 || (a.status === 403 && (a.headers.get('retry-after') || a.headers.get('x-ratelimit-remaining') === '0')) ? 'pause' : a.status === 403 ? 'rechte' : a.status === 404 ? 'ort' : 'dienst');
  return roh ? a.text() : a.json();
}
const packe = async (key, name, wert) => { const s = await verschluessle(key, 'abgleich:' + name, wert); return b64(s.iv) + '.' + b64(s.ct); };
async function packeAus(key, name, text) {
  let w; try { const [iv, ct] = text.trim().split('.'); w = await entschluessle(key, { id: 'abgleich:' + name, iv: un64(iv), ct: un64(ct) }); } catch { throw new AbgleichFehler('kaputt'); }
  if (w.v !== 1 && w.v !== 2) throw new AbgleichFehler('version');
  return w;
}
export async function liesKopf(z) {
  const r = await ruf(z, '');
  if (!r.private) throw new AbgleichFehler('oeffentlich');
  z.zweig = r.default_branch || 'main';
  const t = await ruf(z, `/contents/kopf.json?ref=${encodeURIComponent(z.zweig)}`, { roh: true, erlaubt: [404, 409] });
  if (typeof t !== 'string') return null;
  let k; try { k = JSON.parse(t); } catch {}
  if (k?.app !== 'gedankenpalast' || !k.kopf) throw new AbgleichFehler('kaputt');
  if (k.version !== 1) throw new AbgleichFehler('version');
  return k;
}
export const pruefeProbe = (key, k) => packeAus(key, 'probe', k.probe).catch(e => { throw e.art === 'kaputt' ? new AbgleichFehler('fremd') : e; });
const kopfText = async (key, kopf) => JSON.stringify({ app: 'gedankenpalast', version: 1, kopf, probe: await packe(key, 'probe', { v: 1 }) });
export const neuerZustand = (repo, token) => ({ repo, token, zweig: 'main', head: '', baum: '', shas: {}, basis: new Map() });

// Erstes Gerät richtet den Speicher ein, jedes weitere muss denselben Datenschlüssel haben.
export async function verbinde(z, key, kopf) {
  const k = await liesKopf(z);
  if (k) return pruefeProbe(key, k);
  await ruf(z, '/contents/kopf.json', { m: 'PUT', daten: { message: 'Einrichtung', content: btoa(await kopfText(key, kopf)) } });
}

async function hole(z, key) {
  const ref = await ruf(z, '/git/ref/heads/' + encodeURIComponent(z.zweig)), head = ref.object.sha;
  if (head === z.head) return { head, baum: z.baum, shas: z.shas, fern: z.basis, neu: [] };
  const baum = (await ruf(z, '/git/commits/' + head)).tree.sha, t = await ruf(z, '/git/trees/' + baum);
  if (t.truncated || !t.tree.some(x => x.path === 'kopf.json')) throw new AbgleichFehler('kaputt');
  const shas = Object.fromEntries(t.tree.filter(x => FACH.test(x.path)).map(x => [x.path, x.sha])), holen = Object.keys(shas).filter(n => shas[n] !== z.shas[n]);
  const fern = new Map([...z.basis].filter(([id]) => { const n = fachVon(id); return shas[n] && !holen.includes(n); })), rest = [...holen];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let n; (n = rest.pop());) for (const o of (await packeAus(key, n, await ruf(z, '/git/blobs/' + shas[n], { roh: true }))).objekte) fern.set(o.id, o);
  }));
  return { head, baum, shas, fern, neu: [...new Set([...holen, ...Object.keys(z.shas).filter(n => !shas[n])])] };
}
// Ältere App-Versionen kennen private Räume und das Raumschloss nicht. Version 2 hält sie an, statt Verborgenes zu zeigen oder das Schloss zu verlieren.
const neuartig = o => o.art === 'raum' || (o.art === 'motiv' && !!o.privat);
// null heißt: Ein anderes Gerät war schneller, bitte noch einmal von vorn.
async function schiebe(z, key, stand, faecher, kopf) {
  const je = new Map(faecher.map(n => [n, []]));
  for (const o of stand.values()) je.get(fachVon(o.id))?.push(o);
  const dateien = await Promise.all([...je].map(async ([n, objekte]) => ({ path: n, mode: '100644', type: 'blob', content: await packe(key, n, { v: objekte.some(neuartig) ? 2 : 1, objekte }) })));
  if (kopf) dateien.push({ path: 'kopf.json', mode: '100644', type: 'blob', content: await kopfText(key, kopf) });
  let baum = z.baum, t;
  while (dateien.length) {
    const teil = [dateien.shift()]; let n = teil[0].content.length;
    while (dateien.length && n + dateien[0].content.length < 1_500_000) { n += dateien[0].content.length; teil.push(dateien.shift()); }
    t = await ruf(z, '/git/trees', { m: 'POST', daten: { base_tree: baum, tree: teil } }); baum = t.sha;
  }
  const c = await ruf(z, '/git/commits', { m: 'POST', daten: { message: 'Abgleich', tree: baum, parents: [z.head] } });
  const r = await ruf(z, '/git/refs/heads/' + encodeURIComponent(z.zweig), { m: 'PATCH', daten: { sha: c.sha, force: false }, erlaubt: [409, 422] });
  return r.code ? null : { head: c.sha, baum, shas: Object.fromEntries(t.tree.filter(x => FACH.test(x.path)).map(x => [x.path, x.sha])) };
}
// uebernimm(z, fern) führt zusammen, speichert örtlich samt neuer Basis und gibt den gemeinsamen Stand zurück.
// merke(z, faecher) speichert nur die Basis. Beide laufen nur, wenn der Palast noch offen ist.
export async function gleicheAb(z, key, { uebernimm, merke, kopf }) {
  for (let versuch = 0; versuch < 5; versuch++) {
    const { fern, neu, ...ort } = await hole(z, key), n = { ...z, ...ort, basis: fern };
    const stand = await uebernimm(n, neu, z.basis);
    Object.assign(z, n);
    const faecher = new Set(), k = z.kopfNeu ? kopf() : null;
    for (const [id, o] of stand) if (!gleich(o, fern.get(id))) faecher.add(fachVon(id));
    for (const id of fern.keys()) if (!stand.has(id)) faecher.add(fachVon(id));
    if (!faecher.size && !k) return;
    const p = await schiebe(z, key, stand, [...faecher], k);
    if (!p) { await new Promise(w => setTimeout(w, 300 + Math.random() * 900)); continue; }
    const m = { ...z, ...p, basis: stand }; if (k && k === kopf()) delete m.kopfNeu;
    await merke(m, [...faecher]); Object.assign(z, m); if (!m.kopfNeu) delete z.kopfNeu;
    return;
  }
  throw new AbgleichFehler('dienst');
}
