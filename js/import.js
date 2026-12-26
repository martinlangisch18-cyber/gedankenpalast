// Übernimmt Träume aus Exporten anderer Apps: JSON, CSV oder Text mit Datumszeilen. Reine Funktionen, getestet in scripts/import.test.mjs.
import { nachtDatum, wort } from './regeln.js';
const MONATE = [['januar', 'jan', 'jänner', 'january'], ['februar', 'feb', 'february'], ['märz', 'mär', 'mrz', 'maerz', 'march', 'mar'], ['april', 'apr'], ['mai', 'may'], ['juni', 'jun', 'june'], ['juli', 'jul', 'july'], ['august', 'aug'], ['september', 'sep', 'sept'], ['oktober', 'okt', 'october', 'oct'], ['november', 'nov'], ['dezember', 'dez', 'december', 'dec']];
const monat = s => MONATE.findIndex(l => l.includes(s.toLowerCase().replace('.', ''))) + 1;
const NAMEN = MONATE.flat().sort((a, b) => b.length - a.length).join('|');
const WT = '(?:(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun)[.,]*\\s+)?';
const VOR = '^[\\s#*_>•-]*(?:(?:datum|date)\\s*:\\s*)?' + WT + '(?:den\\s+)?';
const RE = [
  [new RegExp(VOR + '(\\d{4})-(\\d{1,2})-(\\d{1,2})(?!\\d)', 'iu'), m => [m[1], m[2], m[3]]],
  [new RegExp(VOR + '(\\d{1,2})\\.\\s?(\\d{1,2})\\.\\s?(\\d{4}|\\d{2})(?!\\d)', 'iu'), m => [m[3], m[2], m[1]]],
  [new RegExp(VOR + `(\\d{1,2})\\.?\\s+(${NAMEN})\\.?,?\\s+(\\d{4})(?!\\d)`, 'iu'), m => [m[3], monat(m[2]), m[1]]],
  [new RegExp(VOR + `(${NAMEN})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})(?!\\d)`, 'iu'), m => [m[3], monat(m[1]), m[2]]],
  [new RegExp(VOR + '(\\d{1,2})/(\\d{1,2})/(\\d{4}|\\d{2})(?!\\d)', 'iu'), (m, mdy) => mdy ? [m[3], m[1], m[2]] : [m[3], m[2], m[1]]],
];
const p2 = n => String(n).padStart(2, '0');

// Datum am Anfang von s: { datum, zeit (ISO), rest } oder null. Mit Uhrzeit ab 20 Uhr zählt die kommende Nacht.
export function liesDatum(s, mdy = false) {
  s = String(s ?? '').trim();
  if (/^\d{10}(\d{3})?$/.test(s)) return ausZeit(new Date(+s * (s.length === 10 ? 1000 : 1)), '');
  if (/^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:?\d\d)$/.test(s)) { const d = new Date(s); return isNaN(d) ? null : ausZeit(d, ''); }
  for (const [re, teile] of RE) {
    const m = s.match(re); if (!m) continue;
    let [j, mo, t] = teile(m, mdy).map(Number); if (j < 100) j += j < 70 ? 2000 : 1900;
    const d = new Date(j, mo - 1, t); if (d.getMonth() !== mo - 1 || d.getDate() !== t || j < 1900 || j > 2100) return null;
    let rest = s.slice(m[0].length);
    const u = rest.match(/^[\s,T|–-]*(?:um\s+|at\s+)?(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:\s*(uhr|am|pm)\b)?/i);
    if (u && +u[1] < 24 && +u[2] < 60) {
      rest = rest.slice(u[0].length); let h = +u[1]; const ap = u[3]?.toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
      return ausZeit(new Date(j, mo - 1, t, h, +u[2]), rest);
    }
    return { datum: `${j}-${p2(mo)}-${p2(t)}`, zeit: new Date(j, mo - 1, t, 6).toISOString(), rest };
  }
  return null;
}
const ausZeit = (d, rest) => ({ datum: nachtDatum(d), zeit: d.toISOString(), rest });

// 03/04/2025: Reihenfolge aus allen Datumsangaben ableiten. null = nicht entscheidbar
export function monatZuerst(text) {
  let a = false, b = false, da = false;
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\/(\d{1,2})\/\d{2,4}(?!\d)/g)) { da = true; if (+m[1] > 12) a = true; if (+m[2] > 12) b = true; }
  return !da || (a && !b) ? false : b && !a ? true : null;
}

const FELD = {
  text: ['text', 'traum', 'trauminhalt', 'inhalt', 'beschreibung', 'content', 'body', 'description', 'dream', 'dreamtext', 'entry', 'eintrag', 'notes', 'note', 'story'],
  datum: ['datum', 'date', 'dreamdate', 'traumdatum', 'tag', 'day', 'createdat', 'created', 'creationdate', 'timestamp', 'datetime', 'erstellt', 'erstelltam', 'time', 'updatedat'],
  uhr: ['uhrzeit', 'time', 'zeit'], titel: ['titel', 'title', 'name', 'headline', 'überschrift', 'subject', 'betreff'], luzid: ['luzid', 'lucid', 'islucid', 'klartraum', 'luciddream', 'lucidity', 'luzidität'],
  notiz: ['notiz', 'notizen', 'notes', 'note', 'comment', 'kommentar'], tags: ['tags', 'schlagworte', 'stichworte', 'stichwörter', 'labels', 'keywords', 'symbole', 'symbols', 'themes', 'themen', 'personen', 'people', 'orte', 'places'],
};
const putz = k => k.toLowerCase().replace(/[^\p{L}]/gu, '');
const alsText = v => v == null ? '' : Array.isArray(v) ? v.map(alsText).filter(Boolean).join(', ') : typeof v === 'object' ? alsText(v.text ?? v.name ?? v.title ?? v.label ?? '') : String(v).trim();
function luzid(v) {
  const s = alsText(v).toLowerCase();
  return /^(true|1|ja|yes|y|x|luzid|lucid|klartraum)$/.test(s) ? 'luzid' : /^(false|0|nein|no|n|nicht luzid|non-?lucid)$/.test(s) ? 'nicht' : 'unklar';
}
function ausZeilen(zeilen, mdy) {
  const keys = [...new Set(zeilen.flatMap(z => Object.keys(z)))], weg = new Set(), feld = {};
  const laenge = k => zeilen.reduce((a, z) => a + alsText(z[k]).length, 0), istDatum = k => zeilen.filter(z => liesDatum(alsText(z[k]), mdy)).length > zeilen.length / 2;
  for (const f of ['datum', 'text', 'titel', 'luzid', 'notiz', 'uhr']) {
    for (const n of FELD[f]) { const k = keys.find(k => putz(k) === n && !weg.has(k) && (f !== 'datum' || istDatum(k)) && (f !== 'text' || laenge(k))); if (k) { feld[f] = k; weg.add(k); break; } }
  }
  if (!feld.datum) { const k = keys.find(k => !weg.has(k) && istDatum(k)); if (k) { feld.datum = k; weg.add(k); } }
  if (!feld.text) { const k = keys.filter(k => !weg.has(k)).sort((a, b) => laenge(b) - laenge(a))[0]; if (k) { feld.text = k; weg.add(k); } }
  const tags = keys.filter(k => !weg.has(k) && FELD.tags.includes(putz(k))); tags.forEach(k => weg.add(k));
  const traeume = zeilen.map(z => {
    const roh = alsText(z[feld.datum]), d = (feld.uhr && liesDatum(`${roh} ${alsText(z[feld.uhr])}`, mdy)) || liesDatum(roh, mdy), t = tags.map(k => alsText(z[k])).filter(Boolean).join(', ');
    return { datum: d?.datum || null, zeit: d?.zeit || null, titel: alsText(z[feld.titel]), text: alsText(z[feld.text]), luzid: luzid(z[feld.luzid]), notiz: [alsText(z[feld.notiz]), t && 'Schlagworte: ' + t].filter(Boolean).join('\n') };
  }).map(t => t.text ? t : { ...t, text: t.titel, titel: '' });
  return { traeume: traeume.filter(t => t.text), leer: traeume.filter(t => !t.text).length, ignoriert: keys.filter(k => !weg.has(k) && zeilen.some(z => alsText(z[k]))) };
}

export function liesCsv(text) {
  const kopf = text.slice(0, text.search(/\r?\n|$/)), tr = [';', '\t', ','].map(c => [c, kopf.split(c).length]).sort((a, b) => b[1] - a[1])[0][0], aus = [];
  let zeile = [], feld = '', zu = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (zu) { if (c === '"') { if (text[i + 1] === '"') { feld += '"'; i++; } else zu = false; } else feld += c; }
    else if (c === '"' && !feld.trim()) { zu = true; feld = ''; }
    else if (c === tr) { zeile.push(feld); feld = ''; }
    else if (c === '\n') { zeile.push(feld.replace(/\r$/, '')); aus.push(zeile); zeile = []; feld = ''; }
    else feld += c;
  }
  if (feld || zeile.length) { zeile.push(feld); aus.push(zeile); }
  return aus.filter(z => z.some(f => f.trim()));
}
function listen(x, tiefe = 0) {
  if (tiefe > 6 || !x || typeof x !== 'object') return [];
  if (Array.isArray(x)) { const o = x.filter(e => e && typeof e === 'object' && !Array.isArray(e)); return [...(o.length ? [o] : []), ...o.slice(0, 5).flatMap(e => listen(e, tiefe + 1))]; }
  const w = Object.values(x); // auch { "2025-01-01": {...}, ... }
  return [...(w.length > 1 && w.every(e => e && typeof e === 'object' && !Array.isArray(e)) ? [Object.entries(x).map(([k, v]) => ({ ...(liesDatum(k) && { datum: k }), ...v }))] : []), ...w.flatMap(e => listen(e, tiefe + 1))];
}
function ausText(text, mdy) {
  const traeume = [], vorspann = []; let ist = null;
  for (const z of text.split(/\r?\n/)) {
    const d = liesDatum(z, mdy);
    if (d) {
      const r = d.rest.replace(/^[\s:,.|*_–—-]+|[\s*_]+$/g, '');
      ist = { datum: d.datum, zeit: d.zeit, titel: r.length <= 60 && !/[.!?…]$/.test(r) ? r : '', zeilen: [], luzid: 'unklar', notiz: '' };
      if (r && !ist.titel) ist.zeilen.push(r); traeume.push(ist);
    } else (ist ? ist.zeilen : vorspann).push(z);
  }
  const bau = l => l.join('\n').replace(/^\s*[-*_]{3,}\s*$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  if (!traeume.length) return { traeume: text.split(/^\s*[-*_=]{3,}\s*$|\n\s*\n\s*\n/m).map(s => s.trim()).filter(Boolean).map(s => ({ datum: null, zeit: null, titel: '', text: s, luzid: 'unklar', notiz: '' })), leer: 0, ignoriert: [] };
  const l = traeume.map(({ zeilen, ...t }) => ({ ...t, text: bau(zeilen) })).map(t => t.text ? t : { ...t, text: t.titel, titel: '' });
  return { traeume: l.filter(t => t.text), leer: l.filter(t => !t.text).length, ignoriert: [], vorspann: bau(vorspann) };
}

// Vorbereitete Träume mit Motiven: { app: 'gedankenpalast-traeume', motive: [{ name, typ, ober, varianten, bild }], traeume: [{ datum, titel, text, luzid, kontrolle, gefuehle, links: [{ motiv, stelle }] }] }
function ausPaket(j) {
  const s = v => typeof v === 'string' ? v.trim() : '', eins = (v, l, sonst) => l.includes(v) ? v : sonst, je = new Map();
  const motive = (Array.isArray(j.motive) ? j.motive : []).filter(m => s(m?.name)).map(m => ({ name: s(m.name), typ: eins(m.typ, ['ort', 'person', 'handlung', 'symbol'], 'symbol'), ober: s(m.ober) || null, varianten: (m.varianten || []).map(s).filter(Boolean), bild: Number.isInteger(m.bild) && m.bild >= 0 ? m.bild : 0 }));
  const namen = new Set(motive.map(m => m.name)), verbunden = t => (t?.links || []).filter(l => namen.has(l?.motiv)).map(l => ({ motiv: l.motiv, stelle: s(l.stelle) })), alle = (Array.isArray(j.traeume) ? j.traeume : []).map(t => {
    const d = liesDatum(s(t?.datum)), n = je.get(d?.datum) || 0; je.set(d?.datum, n + 1);
    return { datum: d?.datum || null, zeit: d ? new Date(+new Date(d.zeit) + n * 1000).toISOString() : null, titel: s(t?.titel), text: typeof t?.text === 'string' ? t.text : '', notiz: s(t?.notiz), luzid: eins(t?.luzid, ['luzid', 'nicht', 'verdacht'], 'unklar'),
      kontrolle: eins(t?.kontrolle, ['keine', 'etwas', 'viel'], null), gefuehle: (t?.gefuehle || []).map(s).filter(Boolean), links: verbunden(t),
      ...(Array.isArray(t?.teile) && t.teile.length && { teile: t.teile.map(x => ({ privat: x?.privat === true, stellen: x?.stellen, titel: s(x?.titel), luzid: eins(x?.luzid, ['luzid', 'nicht', 'verdacht'], 'unklar'), kontrolle: eins(x?.kontrolle, ['keine', 'etwas', 'viel'], null), gefuehle: (x?.gefuehle || []).map(s).filter(Boolean), links: verbunden(x) })) }) };
  });
  return { traeume: alle.filter(t => t.text.trim()), leer: alle.filter(t => !t.text.trim()).length, ignoriert: [], motive };
}

// Ergebnis: { traeume: [{ datum, zeit, titel, text, luzid, notiz }], leer, ignoriert: [Spalten], vorspann, unklar }
export function lies(text, mdyWahl = null) {
  text = text.replace(/^\uFEFF/, '').normalize('NFC');
  const m = monatZuerst(text), mdy = m ?? mdyWahl ?? false, dazu = r => ({ vorspann: '', ...r, unklar: m === null, mdy });
  if (/^\s*[[{]/.test(text)) {
    let j; try { j = JSON.parse(text); } catch {}
    if (j?.app === 'gedankenpalast') throw new Error('Das ist eine Sicherung aus dem Gedankenpalast. Nimm dafür „Sicherung einspielen“.');
    if (j?.app === 'gedankenpalast-traeume') return dazu(ausPaket(j));
    if (j) {
      if (Array.isArray(j) && j.length && j.every(x => typeof x === 'string')) return dazu(ausZeilen(j.map(text => ({ text })), mdy));
      const best = listen(j).map(l => ausZeilen(l, mdy)).map(r => [r, r.traeume.reduce((a, t) => a + t.text.length + (t.datum ? 500 : 0), 0)]).sort((a, b) => b[1] - a[1])[0];
      if (best) return dazu(best[0]);
    }
  }
  const z = liesCsv(text), breite = z[0]?.length || 0;
  if (z.length > 1 && breite > 1 && z.filter(x => x.length === breite).length >= z.length * .9 && !liesDatum(z[0].join(' ').slice(0, 40), mdy) && z[0].every(x => x.trim().length < 40)) {
    return dazu(ausZeilen(z.slice(1).map(x => Object.fromEntries(z[0].map((k, i) => [k.trim() || 'Spalte ' + (i + 1), x[i] ?? '']))), mdy));
  }
  if (z.length && breite > 1 && z.every(x => x.length === breite) && z.every(x => x.some(f => liesDatum(f, mdy))) && /["\t;]/.test(text)) return dazu(ausZeilen(z.map(x => Object.fromEntries(x.map((f, i) => ['Spalte ' + (i + 1), f]))), mdy));
  return dazu(ausText(text, mdy));
}
// Fehlende Motive anlegen, gleichnamige weiterverwenden. Gibt neue Motive und die Zuordnung Name -> id zurück.
export function legeMotiveAn(motive, vorhanden, neueId, seit) {
  const id = new Map(), neu = [], such = new Map(vorhanden.map(m => [wort(m.name), m]));
  let pos = vorhanden.reduce((a, m) => Math.max(a, m.pos), -1);
  for (const m of motive) {
    const alt = such.get(wort(m.name)); if (alt) { id.set(m.name, alt.id); continue; }
    const n = { id: neueId(), art: 'motiv', typ: m.typ, name: m.name, varianten: m.varianten, ober: null, bild: m.bild, zeichen: '', favorit: false, pos: ++pos, seit, rueckwirkend: false };
    neu.push(n); such.set(wort(m.name), n); id.set(m.name, n.id);
  }
  for (const m of motive) { const n = neu.find(x => x.id === id.get(m.name)), o = id.get(m.ober); if (n && !n.ober && o && o !== n.id && neu.find(x => x.id === o)?.ober !== n.id) n.ober = o; }
  return { neu, id };
}
// Vorhandenen Traum aus einem Paket ergänzen: nur Fehlendes kommt dazu, Eigenes und Verworfenes bleibt. null = nichts zu tun
export function ergaenze(alt, neu, id) {
  const links = (neu.links || []).filter(l => !id(l.motiv) || !(alt.links || []).some(x => x.motiv === id(l.motiv))), gefuehle = (neu.gefuehle || []).filter(g => !alt.gefuehle.includes(g));
  const dazu = {};
  if (links.length) dazu.links = [...alt.links, ...links.map(l => ({ motiv: id(l.motiv), status: 'bestaetigt', stelle: l.stelle, hand: !l.stelle }))];
  if (gefuehle.length) dazu.gefuehle = [...alt.gefuehle, ...gefuehle];
  if (alt.luzid === 'unklar' && neu.luzid !== 'unklar') dazu.luzid = neu.luzid;
  if (!alt.kontrolle && neu.kontrolle && (dazu.luzid || alt.luzid) === neu.luzid) dazu.kontrolle = neu.kontrolle;
  if (!alt.titel && neu.titel) dazu.titel = neu.titel;
  return Object.keys(dazu).length ? { ...alt, ...dazu } : null;
}
// Schneidet einen Text nach [von, bis]-Stellen in Teile. null, wenn etwas fehlen oder doppelt vorkommen würde.
export function zerschneide(text, teile) {
  const alle = teile.flatMap(t => Array.isArray(t.stellen) ? t.stellen : [[-1, -1]]).sort((a, b) => a[0] - b[0]); let pos = 0;
  for (const [von, bis] of alle) { if (!Number.isInteger(von) || !Number.isInteger(bis) || von < pos || bis <= von || bis > text.length || text.slice(pos, von).trim()) return null; pos = bis; }
  if (text.slice(pos).trim()) return null;
  return teile.map(({ stellen: l }) => l.reduce((x, [von, bis], n) => { const luecke = n ? text.slice(l[n - 1][1], von) : ''; return x + (n && (luecke.trim() || von < l[n - 1][1]) ? '\n\n' : luecke) + text.slice(von, bis); }, '').trim());
}
// Vorhandenen Traum aufteilen oder verbergen. Der erste Teil behält die ID, weitere bekommen eine feste, damit zwei Geräte dasselbe Ergebnis haben.
export function baueUm(alt, neu, id, datum) {
  const texte = alt.text.trim() === neu.text.trim() && zerschneide(neu.text, neu.teile); // ältere Importe haben Leerraum am Rand entfernt
  if (!texte) return null;
  const link = l => ({ motiv: id(l.motiv), status: 'bestaetigt', stelle: l.stelle, hand: !l.stelle }), aus = kurz(fingerabdruck(datum, alt.text));
  if (neu.teile.length === 1) return [{ ...alt, privat: neu.teile[0].privat || undefined, links: [...alt.links, ...neu.teile[0].links.filter(l => !alt.links.some(x => x.motiv === id(l.motiv))).map(link)] }];
  const bekannt = new Set(neu.links.map(l => id(l.motiv))), eigene = alt.links.filter(l => !bekannt.has(l.motiv)); // selbst Verknüpftes bleibt erhalten
  return neu.teile.map((t, n) => ({
    ...alt, id: n ? `${alt.id}-${n + 1}` : alt.id, aus, text: texte[n], titel: n || !alt.titel || alt.titel === neu.titel ? t.titel : alt.titel, zeit: new Date(+new Date(alt.zeit) + n).toISOString(), privat: t.privat || undefined,
    luzid: alt.luzid === neu.luzid ? t.luzid : alt.luzid, kontrolle: alt.kontrolle === neu.kontrolle ? t.kontrolle : alt.kontrolle, gefuehle: [...new Set([...t.gefuehle, ...alt.gefuehle.filter(g => !neu.gefuehle.includes(g))])],
    links: [...t.links.map(link), ...eigene.filter(l => l.stelle && texte.some(x => x.includes(l.stelle)) ? texte[n].includes(l.stelle) : !n)], ...(n && { notiz: '', deutung: '' }),
  }));
}
export const kurz = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let k = 0; k < s.length; k++) { const c = s.charCodeAt(k); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
export const fingerabdruck = (datum, text) => datum + '|' + wort(text).replace(/[^\p{L}\p{N}]/gu, '');
// Dateien ohne UTF-8 (ältere Windows-Exporte) werden als Windows-1252 gelesen.
export function dekodiere(puffer) {
  const b = new Uint8Array(puffer);
  if (b[0] === 0x50 && b[1] === 0x4b) throw new Error('Das ist eine ZIP- oder Word-Datei. Entpacke sie oder kopiere den Text in das Feld.');
  if (b[0] === 0x25 && b[1] === 0x50) throw new Error('PDF kann ich nicht lesen. Kopiere den Text in das Feld.');
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
