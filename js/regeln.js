// Regelwerk ohne KI: Fundstellen, Zählungen, Regalbretter. Reine Funktionen, getestet in scripts/regeln.test.mjs.
export const wort = s => s.normalize('NFKC').toLocaleLowerCase('de');

// Wörter mit Position im unveränderten Original. Dadurch steckt "See" nie in "Seele".
export function zerlege(text) {
  const aus = [], re = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu;
  let m, ende = 0;
  while ((m = re.exec(text))) {
    const satz = !aus.length || /[.!?\n:;„“"»«]/.test(text.slice(ende, m.index));
    ende = m.index + m[0].length;
    aus.push({ w: wort(m[0]), roh: m[0], von: m.index, bis: ende, satz });
  }
  return aus;
}

const NEIN = new Set('kein keine keinen keinem keiner keines nicht ohne nie niemals weder'.split(' '));

export function baueIndex(motive) {
  const index = new Map();
  for (const m of motive) for (const s of [m.name, ...(m.varianten || [])]) {
    const t = zerlege(s);
    if (!t.length) continue;
    const e = { id: m.id, t: t.map(x => x.w), gross: m.typ !== 'handlung' && t.length === 1 && /^\p{Lu}/u.test(t[0].roh) };
    if (!index.has(e.t[0])) index.set(e.t[0], []);
    index.get(e.t[0]).push(e);
  }
  for (const l of index.values()) l.sort((a, b) => b.t.length - a.t.length); // Phrasen vor Einzelwörtern
  return index;
}

// Fundstellen: [{ id, von, bis, unsicher }]. unsicher = Verneinung davor oder ein Hauptwort steht kleingeschrieben da.
export function finde(tokens, index) {
  const aus = [];
  for (let i = 0; i < tokens.length;) {
    const liste = index.get(tokens[i].w) || [];
    const passt = liste.filter(e => e.t.every((w, k) => tokens[i + k]?.w === w));
    if (!passt.length) { i++; continue; }
    const n = passt[0].t.length;
    let nein = false;
    for (let k = i - 1; k >= 0 && k >= i - 3 && !tokens[k + 1].satz; k--) if (NEIN.has(tokens[k].w)) nein = true;
    const treffer = passt.filter(e => e.t.length === n);
    for (const e of treffer) if (!aus.some(a => a.id === e.id && a.von === tokens[i].von)) aus.push({
      id: e.id, von: tokens[i].von, bis: tokens[i + n - 1].bis,
      unsicher: nein || treffer.some(x => x.id !== e.id) || (e.gross && /^\p{Ll}/u.test(tokens[i].roh)),
    });
    i += n;
  }
  return aus;
}

// links eines Traums: [{ motiv, status: 'bestaetigt' | 'verworfen', stelle, hand }]
export const bestaetigt = t => [...new Set((t.links || []).filter(l => l.status === 'bestaetigt').map(l => l.motiv))];

// Offene Vorschläge, je Motiv einer. Ältere Träume nur, wenn das Motiv rückwirkend freigegeben ist.
export function vorschlaege(traum, funde, motive) {
  const fertig = new Set((traum.links || []).map(l => l.motiv)), aus = new Map();
  for (const f of funde) {
    const m = motive.get(f.id);
    if (!m || fertig.has(f.id)) continue;
    if (!m.rueckwirkend && (traum.geaendert || traum.importiert || traum.zeit) < m.seit) continue;
    const alt = aus.get(f.id);
    if (!alt || (alt.unsicher && !f.unsicher)) aus.set(f.id, f);
  }
  return [...aus.values()];
}

// Nach einer Textänderung: Zuordnungen aus dem Text gelten nur, solange die Stelle noch vorkommt.
export function pflegeLinks(traum, funde, tokens) {
  const da = new Set(funde.map(f => f.id));
  return (traum.links || []).filter(l => l.hand || da.has(l.motiv) || (l.stelle && suchfunktion('"' + l.stelle + '"')(tokens)?.length));
}

export const paar = (a, b) => a < b ? a + '|' + b : b + '|' + a;

export function wurzel(id, motive) {
  const weg = new Set();
  while (motive.get(id)?.ober && motive.has(motive.get(id).ober) && !weg.has(id)) { weg.add(id); id = motive.get(id).ober; }
  return id;
}
export function mitOber(ids, motive) {
  const aus = new Set();
  for (let id of ids) while (id && motive.has(id) && !aus.has(id)) { aus.add(id); id = motive.get(id).ober; }
  return aus;
}
export function kinder(id, motive) {
  const aus = new Set([id]);
  let neu = true;
  while (neu) { neu = false; for (const m of motive.values()) if (m.ober && aus.has(m.ober) && !aus.has(m.id)) { aus.add(m.id); neu = true; } }
  return aus;
}

// Ein Traum ist verborgen, wenn er selbst oder eines seiner Motive (auch ein Oberbegriff) als privat markiert ist.
export const privatDurch = (t, motive) => [...mitOber(bestaetigt(t), motive)].find(id => motive.get(id).privat);
export const istVerborgen = (t, motive) => !!t.privat || !!privatDurch(t, motive);
// Private Motive und solche, die nur in verborgenen Träumen vorkommen. Auch ihre Namen sollen draußen nicht auftauchen.
export function verborgen(traeume, motive) {
  const drin = new Set(), offen = new Set();
  for (const id of motive.keys()) if ([...mitOber([id], motive)].some(x => motive.get(x).privat)) drin.add(id);
  for (const t of traeume) for (const id of mitOber(bestaetigt(t), motive)) (istVerborgen(t, motive) ? drin : offen).add(id);
  for (const id of offen) drin.delete(id);
  return drin;
}
// Je Traum zählt ein Motiv einmal, je Paar ein gemeinsamer Traum einmal.
export function zaehle(traeume, motive, ober = false, aus = new Set()) {
  const einzeln = new Map(), paare = new Map();
  for (const t of traeume) {
    const ids = [...new Set(bestaetigt(t).filter(id => motive.has(id) && !aus.has(id)).map(id => ober ? wurzel(id, motive) : id))];
    ids.forEach((a, i) => {
      einzeln.set(a, (einzeln.get(a) || 0) + 1);
      for (const b of ids.slice(i + 1)) {
        if (mitOber([a], motive).has(b) || mitOber([b], motive).has(a)) continue; // selbst angelegte Hierarchie ist keine Entdeckung
        paare.set(paar(a, b), (paare.get(paar(a, b)) || 0) + 1);
      }
    });
  }
  return { einzeln, paare };
}

export function luzidVergleich(traeume, hat) {
  const r = { mit: { luzid: 0, bekannt: 0, unbekannt: 0 }, ohne: { luzid: 0, bekannt: 0, unbekannt: 0 } };
  for (const t of traeume) {
    const g = hat(t) ? r.mit : r.ohne;
    if (t.luzid === 'luzid') { g.luzid++; g.bekannt++; } else if (t.luzid === 'nicht') g.bekannt++; else g.unbekannt++;
  }
  return r;
}

/* Regal: Jeder Traum trägt Merkmale wie "m:<Motiv>", "g:<Gefühl>", "k:luzid", "p:<Mondphase>". Ein Pfad ist eine Liste von Merkmalen,
   die Bretter sind die Merkmale, die innerhalb des Pfads noch vorkommen. */
export function merkmale(t, motive) {
  const aus = new Set([...mitOber(bestaetigt(t), motive)].map(id => 'm:' + id));
  for (const g of t.gefuehle || []) aus.add('g:' + g);
  if (t.luzid === 'luzid') aus.add('k:luzid');
  if (t.luzid === 'verdacht') aus.add('k:verdacht');
  return aus;
}
export function bretter(traeume, pfad, merk, motive) {
  const drin = traeume.filter(t => pfad.every(p => merk(t).has(p)));
  const sperre = new Set(pfad);
  for (const p of pfad) if (p.startsWith('m:')) for (const o of mitOber([p.slice(2)], motive)) sperre.add('m:' + o);
  const map = new Map(), rest = [];
  for (const t of drin) {
    let n = 0;
    for (const k of merk(t)) if (!sperre.has(k)) { if (k[0] !== 'p') n++; if (!map.has(k)) map.set(k, []); map.get(k).push(t); }
    if (!n) rest.push(t);
  }
  return { drin, bretter: [...map].map(([k, l]) => ({ k, traeume: l })).sort((a, b) => b.traeume.length - a.traeume.length || (a.k < b.k ? -1 : 1)), rest };
}

// Verwandte Träume: seltene gemeinsame Merkmale wiegen mehr als häufige.
export function verwandte(t, traeume, merk, n = 4) {
  const ich = merk(t), haeufig = new Map();
  if (!ich.size) return [];
  for (const x of traeume) for (const k of merk(x)) if (ich.has(k)) haeufig.set(k, (haeufig.get(k) || 0) + 1);
  const gewicht = k => (k[0] === 'm' ? 1 : .35) * Math.log(1 + traeume.length / haeufig.get(k));
  return traeume.filter(x => x.id !== t.id).map(x => {
    const gemeinsam = [...merk(x)].filter(k => ich.has(k) && k[0] !== 'p');
    return { t: x, gemeinsam, p: gemeinsam.reduce((s, k) => s + gewicht(k), 0) };
  }).filter(x => x.gemeinsam.some(k => k[0] === 'm')).sort((a, b) => b.p - a.p || (a.t.zeit < b.t.zeit ? 1 : -1)).slice(0, n);
}

const STOPP = new Set(('ich du er sie es wir ihr der die das den dem des ein eine einen einem einer eines und oder aber dann als wie wo was wer da dort hier mein meine meinen meinem meiner ' +
  'sein seine ihre nicht kein keine im in am an auf aus bei mit nach von zu zum zur über unter vor hinter war bin ist hatte habe hat traum träume traums mal zeit moment gefühl nacht ' +
  'art teil weile anfang ende seite stelle ding dinge sache sachen leute alles nichts etwas jemand irgendwann plötzlich danach später heute gestern morgen').split(' '));
// Wiederkehrende Hauptwörter, die noch kein Motiv sind. Satzanfänge zählen nicht, weil dort jedes Wort groß ist.
// Was vor allem im verborgenen Raum vorkommt, soll draußen auch in den Mustern nicht auftauchen: Handlungen und Symbole, deren Träume überwiegend drin liegen.
export function meistDrin(traeume, motive) {
  const z = new Map();
  for (const t of traeume) { const v = istVerborgen(t, motive); for (const id of new Set(bestaetigt(t))) if (['handlung', 'symbol'].includes(motive.get(id)?.typ)) { const e = z.get(id) || [0, 0]; e[+v]++; z.set(id, e); } }
  return new Set([...z].filter(([, [offen, drin]]) => drin > 1 && drin >= offen).map(([id]) => id));
}
// Dasselbe für Wörter ohne Schild: mindestens zweimal drin und dort anteilig häufiger als draußen.
export function typischDrin(drin, offen) {
  const zahl = l => { const z = new Map(); for (const tokens of l) for (const w of new Set(tokens.map(t => t.w))) z.set(w, (z.get(w) || 0) + 1); return z; }, a = zahl(drin), b = zahl(offen);
  return new Set([...a].filter(([w, n]) => n > 1 && n / drin.length > (b.get(w) || 0) / Math.max(1, offen.length)).map(([w]) => w));
}
export function kandidaten(liste, index, mind = 3, aus = new Set()) {
  const z = new Map();
  for (const { tokens } of liste) {
    const da = new Map();
    for (const t of tokens) if (!t.satz && t.w.length > 2 && /^\p{Lu}/u.test(t.roh) && !STOPP.has(t.w) && !index.has(t.w) && !aus.has(t.w)) da.set(t.w, t.roh);
    for (const [w, roh] of da) { const e = z.get(w) || { roh, n: 0 }; e.n++; z.set(w, e); }
  }
  return [...z.values()].filter(e => e.n >= mind).sort((a, b) => b.n - a.n || a.roh.localeCompare(b.roh, 'de'));
}

// Suche: alle Wörter müssen als ganze Wörter vorkommen, "in Anführungszeichen" als Phrase. anfang = auch Wortanfänge.
export function suchfunktion(frage, anfang = false) {
  const teile = [];
  const rest = frage.replace(/[„“”"»«]([^„“”"»«]+)[„“”"»«]/g, (_, p) => { teile.push(zerlege(p).map(t => t.w)); return ' '; });
  for (const t of zerlege(rest)) teile.push([t.w]);
  const ok = (a, b, letzte) => a === b || (anfang && letzte && a.startsWith(b));
  return tokens => {
    const stellen = [];
    for (const p of teile) {
      if (!p.length) continue;
      let da = false;
      for (let i = 0; i + p.length <= tokens.length; i++) if (p.every((w, k) => ok(tokens[i + k].w, w, k === p.length - 1))) {
        da = true; stellen.push({ von: tokens[i].von, bis: tokens[i + p.length - 1].bis });
      }
      if (!da) return null;
    }
    return stellen.sort((a, b) => a.von - b.von);
  };
}

// Träume ab 20 Uhr gehören zur kommenden Nacht. Datum = Tag des Aufwachens.
export const tag = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function nachtDatum(d = new Date()) {
  return tag(new Date(d.getFullYear(), d.getMonth(), d.getDate() + (d.getHours() >= 20 ? 1 : 0)));
}

// Zusammenführen: alles von "weg" wandert zu "ziel". Gibt geänderte Träume und Motive zurück.
export function fuehreZusammen(weg, ziel, traeume, motive) {
  const w = motive.get(weg), z = structuredClone(motive.get(ziel));
  const da = new Set([z.name, ...z.varianten].map(wort));
  for (const v of [w.name, ...w.varianten]) if (!da.has(wort(v))) { da.add(wort(v)); z.varianten.push(v); }
  if (!z.zeichen) z.zeichen = w.zeichen;
  if (!z.ober && w.ober && !kinder(ziel, motive).has(w.ober)) z.ober = w.ober;
  if (z.ober === weg) z.ober = w.ober && !kinder(ziel, motive).has(w.ober) ? w.ober : null;
  const gm = [z], gt = [];
  for (const m of motive.values()) if (m.ober === weg && m.id !== ziel) gm.push({ ...m, ober: z.ober === m.id ? null : ziel });
  for (const t of traeume) {
    const a = (t.links || []).find(l => l.motiv === weg);
    if (!a) continue;
    const b = t.links.find(l => l.motiv === ziel);
    const neu = !b || (b.status === 'verworfen' && a.status === 'bestaetigt') ? { ...a, motiv: ziel } : { ...b, hand: b.hand || a.hand };
    gt.push({ ...t, links: [...t.links.filter(l => l.motiv !== weg && l.motiv !== ziel), neu] });
  }
  return { motive: gm, traeume: gt };
}
