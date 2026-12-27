import * as R from './regeln.js';
import * as K from './krypto.js';
import * as D from './speicher.js';
import { TUEREN, tuer, szene, ico } from './bilder.js';
import { demo } from './demo.js';
import * as I from './import.js';
import * as G from './abgleich.js';
import { PHASEN, phase, mondbild } from './mond.js';
import { buch as bucheOeffnen } from './buch.js';

/* ---------- Kleine Helfer ---------- */
class Roh { constructor(s) { this.s = s; } toString() { return this.s; } }
const roh = s => new Roh(s);
const sicher = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const teil = v => v === null || v === undefined || v === false ? '' : Array.isArray(v) ? v.map(teil).join('') : v instanceof Roh ? v.s : sicher(v);
const h = (t, ...v) => roh(t.reduce((a, s, i) => a + teil(v[i - 1]) + s));
const i = n => roh(ico(n));
const $ = s => document.querySelector(s);
const app = $('#app'), nav = $('#nav'), blatt = $('#blatt');
const merke = { lies: (k, v) => { try { return localStorage.getItem('gp-' + k) ?? v; } catch { return v; } }, setze: (k, v) => { try { localStorage.setItem('gp-' + k, v); } catch {} } };
const zahl = (n, ein, viele) => `${n.toLocaleString('de-DE')} ${n === 1 ? ein : viele}`;
const traeumeText = n => zahl(n, 'Traum', 'Träume');
const alsTag = s => new Date(s + 'T12:00:00');
const datumLang = s => alsTag(s).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const datumKurz = s => alsTag(s).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
const uhr = d => new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
let meldungTimer;
function melde(text) { const m = $('#meldung'); m.textContent = text; m.classList.add('da'); clearTimeout(meldungTimer); meldungTimer = setTimeout(() => m.classList.remove('da'), 3200); }

const TYPEN = { ort: ['Ort', 'Orte'], person: ['Person', 'Personen'], handlung: ['Handlung', 'Handlungen'], symbol: ['Symbol', 'Symbole'] };
const LUZID = { luzid: 'Luzid', nicht: 'Nicht luzid', verschwommen: 'Verschwommen', verdacht: 'Traumverdacht' }; // 'unklar' heißt: noch keine Angabe
const KONTROLLE = { keine: 'Gar nicht', etwas: 'Etwas', viel: 'Viel' }; // ältere Angaben, neue sind Zahlen von 1 bis 10
const steuerText = k => typeof k === 'number' ? k + ' von 10' : KONTROLLE[k] || '';
const KLARHEIT = ['', 'Nur ein Gefühl', 'Bruchstücke', 'Teilweise', 'Klar', 'Wie echt'];
const GEFUEHLE = ['Freude', 'Spaß', 'Staunen', 'Ruhe', 'Stärke', 'Macht', 'Sehnsucht', 'Angst', 'Trauer', 'Wut', 'Neid', 'Scham', 'Kraftlosigkeit'];
const TECHNIKEN = ['WILD', 'MILD', 'WBTB'];
const LEDER = ['#5a2a26', '#25375c', '#2f4a3c', '#5a3c22', '#4a3158', '#1f4b55', '#54472d', '#4b2f3a'];

/* ---------- Bestand ---------- */
let S = null; // offener Tresor, null = gesperrt
function neuerBestand(objekte, key, kopf, istDemo) {
  S = { key, kopf, demo: istDemo, raum: false, motive: new Map(), traeume: new Map(), naechte: new Map(), schloss: new Map(), tok: new WeakMap() };
  objekte.forEach(einordnen); frisch();
}
const fach = o => S[{ motiv: 'motive', traum: 'traeume', nacht: 'naechte', raum: 'schloss' }[o.art]];
const einordnen = o => fach(o)?.set(o.id, o);
function frisch() { S.liste = S.index = S.voll = S.still = S.offen = null; S.merk = new WeakMap(); }
const tokens = t => { let x = S.tok.get(t); if (!x) S.tok.set(t, x = R.zerlege(t.text)); return x; };
const index = () => S.index ??= R.baueIndex([...S.motive.values()].filter(m => !still().has(m.id)));
const funde = t => R.finde(tokens(t), index());
const pflege = t => R.pflegeLinks(t, R.finde(tokens(t), S.voll ??= R.baueIndex([...S.motive.values()])), tokens(t)); // immer mit allen Motiven, sonst gingen Verknüpfungen verloren
const merk = t => { let x = S.merk.get(t); if (!x) S.merk.set(t, x = R.merkmale(t, S.motive).add('p:' + phase(datum(t)))); return x; };
const datum = t => S.naechte.get(t.nacht)?.datum || t.zeit.slice(0, 10);
// Verborgener Raum: S.raum entscheidet, welche Hälfte des Bestands die Ansichten sehen. Alles liest über alle() und traum().
const hier = t => R.istVerborgen(t, S.motive) === S.raum;
const durch = t => S.motive.get(R.privatDurch(t, S.motive)); // verborgener Raum, durch den dieser Traum verborgen ist
const bleibtDrin = t => S.raum && !R.istVerborgen(t, S.motive) ? { ...t, privat: true } : t; // Lösen eines Motivs holt keinen Traum heraus
const traum = id => { const t = S.traeume.get(id); return t && hier(t) ? t : undefined; };
const still = () => S.still ??= S.raum ? new Set() : R.verborgen(S.traeume.values(), S.motive);
const meistDrin = () => S.raum ? new Set() : R.meistDrin(S.traeume.values(), S.motive); // zählt draußen in den Mustern nicht mit
const nurDrin = () => S.raum ? new Set() : new Set([...R.typischDrin([...S.traeume.values()].filter(t => !hier(t)).map(tokens), alle().map(tokens)), ...R.baueIndex([...still()].map(id => S.motive.get(id))).keys()]);
const motiv = id => still().has(id) ? undefined : S.motive.get(id);
const alle = () => S.liste ??= [...S.traeume.values()].filter(hier).sort((a, b) => datum(b).localeCompare(datum(a)) || b.zeit.localeCompare(a.zeit));
const offene = () => S.offen ??= alle().flatMap(t => R.vorschlaege(t, funde(t), S.motive).map(f => ({ t, f })));
const motivListe = typ => [...S.motive.values()].filter(m => (!typ || m.typ === typ) && !still().has(m.id)).sort((a, b) => a.pos - b.pos);
const nachbarn = m => motivListe(m.typ);

// Schreibvorgänge laufen nacheinander, damit nie ein alter Stand einen neueren überholt.
let kette = Promise.resolve();
function sichere(objekte, loeschen = []) {
  const s = S;
  const lauf = kette.then(async () => {
    if (!s.demo) await D.speichere(s.key, objekte, loeschen);
    if (S !== s) return;
    objekte.forEach(einordnen);
    for (const id of loeschen) for (const f of [S.motive, S.traeume, S.naechte, S.schloss]) f.delete(id);
    frisch();
    if (!s.demo) { merke.setze('geaendert', Date.now()); plane(); }
  });
  kette = lauf.catch(() => {});
  return lauf;
}

/* ---------- Texte zu Träumen ---------- */
const kName = k => k[0] === 'm' ? S.motive.get(k.slice(2))?.name ?? '' : k[0] === 'g' ? k.slice(2) : k[0] === 'p' ? PHASEN[k[2]] : { 'k:luzid': 'Klarträume', 'k:verdacht': 'Traumverdacht' }[k];
const kGibt = k => k[0] === 'm' ? !!motiv(k.slice(2)) : k[0] === 'g' || /^p:[0-7]$/.test(k) || k === 'k:luzid' || k === 'k:verdacht';
function titel(t, ohne = []) {
  if (t.titel) return t.titel;
  const raus = new Set(ohne), rang = { ort: 0, handlung: 1, person: 2, symbol: 3 };
  const n = R.bestaetigt(t).filter(id => S.motive.has(id) && !raus.has('m:' + id)).map(id => S.motive.get(id)).sort((a, b) => rang[a.typ] - rang[b.typ]).slice(0, 3).map(m => m.name);
  return n.length ? n.join(', ') : anfang(t.text, 38);
}
const anfang = (s, n) => { s = s.replace(/\s+/g, ' ').trim(); return s.length <= n ? s || 'Ohne Text' : s.slice(0, n).replace(/\s\S*$/, '') + ' …'; };
function ausschnitt(text, von, bis) {
  let a = Math.max(0, von - 70), b = Math.min(text.length, bis + 80);
  if (a) a = text.indexOf(' ', a) + 1 || a; if (a > von) a = von;
  if (b < text.length) b = Math.max(bis, text.lastIndexOf(' ', b));
  return h`${a ? '… ' : ''}${text.slice(a, von)}<mark>${text.slice(von, bis)}</mark>${text.slice(bis, b)}${b < text.length ? ' …' : ''}`;
}
const stelleVon = (t, ids) => { const f = funde(t).find(x => ids.has(x.id)); return f ? ausschnitt(t.text, f.von, f.bis) : h`${anfang(t.text, 150)}`; };
const eintrag = (t, text, ohne) => h`<div class="eintragzeile"><a class="eintrag" href="#/traum/${t.id}"><span class="klein">${datumKurz(datum(t))}${t.luzid === 'luzid' ? h` · <span class="blau">Luzid</span>` : ''}</span><strong>${titel(t, ohne)}</strong><p>${text || anfang(t.text, 220)}</p></a><a class="nackt stift" href="#/schreiben/${t.id}?mehr=1" aria-label="${titel(t, ohne)} bearbeiten">${i('stift')}</a></div>`;
const regalLink = (p, o) => '#/regal?' + new URLSearchParams({ ...(p.length && { p: p.join(',') }), ...(o && { o }) });

/* ---------- Wege ---------- */
const NAV = [['palast', 'Palast', '#/'], ['regal', 'Regal', '#/regal'], ['muster', 'Muster', '#/muster'], ['suche', 'Suche', '#/suche']];
const rollstand = new Map();
let jetzt = '';
function geh(hash, ersetze) {
  if (!ersetze) merkeStand();
  history[ersetze ? 'replaceState' : 'pushState'](ersetze ? history.state : { von: jetzt }, '', hash);
  zeige(0);
}
const merkeStand = () => rollstand.set(jetzt, { y: scrollY, quer: [...app.querySelectorAll('.buecher')].map(x => x.scrollLeft), buch: lese?.rolle });
const zurueck = weg => history.length > 1 && rollstand.size ? history.back() : geh(weg || '#/', true);
function zeige(rolle) {
  if (blatt.open) blatt.close();
  if (!S) return;
  if (ed && !location.hash.startsWith('#/schreiben/' + ed.t.id)) schliesseEntwurf();
  const [weg, frage] = (location.hash.slice(2) || '').split('?'), [seite = '', ...rest] = weg.split('/'), q = new URLSearchParams(frage);
  const bau = { '': palast, regal, muster, suche, traum: buchSeite, details: traumSeite, neu: editor, schreiben: editor, motiv: motivSeite, pruefen, nacht: nachtSeite, mehr, import: importSeite, abgleich: abgleichSeite }[seite] || palast;
  const stand = rolle === undefined ? rollstand.get(location.hash) : null;
  jetzt = location.hash; lese?.zu(); lese = null; kontexte.clear();
  document.body.className = seite === 'neu' || seite === 'schreiben' ? 'schreibt' : '';
  const bereich = { '': 'palast', regal: 'regal', traum: 'regal', details: 'regal', motiv: 'regal', muster: 'muster', pruefen: 'muster', suche: 'suche' }[seite];
  nav.innerHTML = teil(NAV.map(([id, name, ziel]) => h`<a href="${ziel}" ${bereich === id ? roh('aria-current="page"') : ''}>${i(id)}${name}</a>`));
  const inhalt = bau(rest, q);
  if (inhalt) setze(inhalt);
  if (seite === 'suche') sucheTreffer();
  scrollTo(0, rolle ?? stand?.y ?? 0);
  if (stand) { app.querySelectorAll('.buecher').forEach((x, n) => { if (stand.quer[n]) x.scrollLeft = stand.quer[n]; }); if (lese && stand.buch) lese.rolle = stand.buch; }
  if (ab?.wartet) plane(500);
}
function setze(inhalt) { app.innerHTML = (S?.raum && !/schreibt|liest/.test(document.body.className) ? teil(h`<p class="klein raumzeile">Verborgener Raum <button class="textlink" data-tu="raumzu">Verlassen</button></p>`) : '') + (S?.demo && !/schreibt|liest/.test(document.body.className) ? teil(h`<p class="klein" style="position:relative;z-index:3;text-align:center">Beispielträume, nichts wird gespeichert. <button class="textlink" data-tu="sperren">Beenden</button></p>`) : '') + teil(inhalt); }
const kopf = (weg, rechts) => h`<div class="kopf"><button class="nackt" data-tu="zurueck" data-weg="${weg || '#/'}" aria-label="Zurück">${i('zurueck')}</button>${rechts || ''}</div>`;
const auswahl = (name, werte, ist, klasse = '') => h`<div class="segment ${klasse}" role="group" data-name="${name}">${Object.entries(werte).map(([k, v]) => h`<button type="button" data-tu="waehle" data-wert="${k}" aria-pressed="${String(ist) === k}">${v}</button>`)}</div>`;

/* ---------- Palast ---------- */
function palast() {
  const orte = motivListe('ort'), z = R.zaehle(alle(), S.motive, false, meistDrin()), n = id => mitKindern(id).length, offen = offene().length;
  const abend = motivListe().filter(m => m.favorit && m.zeichen), std = new Date().getHours(), istAbend = std >= 18 || std < 4;
  const paare = [...z.paare].filter(p => p[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 2);
  const zeichen = abend.length ? h`<h2>Für heute Abend</h2><div class="stapel">${abend.map(m => h`<a href="${regalLink(['m:' + m.id])}"><p class="zeichen">${m.zeichen}</p><p class="klein">${m.name}</p></a>`)}</div>` : '';
  const alleOrte = orte.slice(0, 9);
  return h`<header class="saal ${alle().length ? 'voll' : ''}"><img src="img/saal.webp" alt="" width="1440" height="1800"><span class="vorhang"></span><span class="vorhang rechts"></span><div class="oben"><button class="nackt" data-tu="sperren" aria-label="Sperren">${i('schloss')}</button><a class="nackt" href="#/mehr" aria-label="Einstellungen und Sicherung">${i('mehr')}</a></div>
    <h1 tabindex="-1" ${S.raum ? '' : roh('id="palasttitel"')}>${S.raum ? 'Verborgener Raum' : 'Gedankenpalast'}</h1><p class="unter klein">${alle().length ? traeumeText(alle().length) + (S.raum ? ', nur hier sichtbar' : ' im Regal') : 'Noch sind die Regale leer.'}</p><button class="knopf aufnahme" data-tu="neu">Traum festhalten</button></header>
    ${alle().length ? h`<div class="regal neueste">${brett('Neueste', alle(), '#/regal?o=zeit', [], 12, true)}</div>${alle().slice(0, 12).some(unfertig) ? h`<p class="klein federhinweis">${i('feder')}Noch nicht fertig, öffnet sich direkt zum Weiterschreiben</p>` : ''}` : ''}
    ${offen ? h`<a class="zeile" href="#/pruefen"><span>${zahl(offen, 'Fundstelle wartet', 'Fundstellen warten')}<small>Bestätigen, dann wandern die Träume in ihre Regale</small></span>${i('weiter')}</a>` : ''}
    ${ab?.fehler && !AB_STILL.includes(ab.fehler) ? h`<a class="zeile" href="#/abgleich"><span>Der Abgleich braucht dich<small>${abStatus()}</small></span>${i('weiter')}</a>` : ''}
    ${sicherungFaellig() ? h`<a class="zeile" href="#/mehr"><span>Sicherung anlegen<small>${ab ? 'Der Abgleich ersetzt keine Sicherung' : 'Deine Träume liegen nur auf diesem Gerät'}</small></span>${i('weiter')}</a>` : ''}
    ${istAbend ? zeichen : ''}
    ${alle().length ? '' : S.raum ? h`<h2>Noch leer</h2><p class="klein">Was du hier schreibst, bleibt hier. Vorhandene Träume holst du über „Details“ und „In den verborgenen Raum“.</p>` : h`<h2>Der erste Eintrag</h2><p class="klein">Drei Stichwörter genügen. Danach wählst du daraus Orte, Personen und Handlungen, und jedes davon beschriftet ein eigenes Regalbrett.</p><a class="textlink" href="#/import">Träume aus einer anderen App übernehmen</a>`}
    ${paare.length ? h`<h2>Oft zusammen</h2><div class="regal">${paare.map(([k]) => { const p = k.split('|').map(x => 'm:' + x); return brett(p.map(kName).join(' + '), alle().filter(t => p.every(x => R.bestaetigt(t).includes(x.slice(2)))), regalLink(p), p); })}</div>` : ''}
    ${orte.length ? h`<h2>Orte</h2><div class="tueren">${alleOrte.map(m => h`<a href="${regalLink(['m:' + m.id])}">${roh(tuer(m.bild))}<div>${m.name}<span>${traeumeText(n(m.id))}</span></div></a>`)}</div>${orte.length > 9 ? h`<a class="textlink mt" href="#/regal?f=ort">Alle ${orte.length} Orte</a>` : ''}` : ''}
    ${alle().length ? h`<h2>Weitere Räume</h2><div class="zeilen">${['person', 'handlung', 'symbol'].map(t => h`<a class="zeile" href="#/regal?f=${t}"><span>${TYPEN[t][1]}</span><span class="n klein">${motivListe(t).length}</span>${i('weiter')}</a>`)}
      <a class="zeile" href="${regalLink(['k:luzid'])}"><span>Klarträume</span><span class="n klein">${alle().filter(t => t.luzid === 'luzid').length}</span>${i('weiter')}</a></div>` : ''}
    ${istAbend ? '' : zeichen}
    <h2>Diese Nacht</h2><a class="zeile zeilen" href="#/nacht/${R.nachtDatum()}"><span>Technik oder Nacht ohne Erinnerung<small>WILD, MILD und WBTB zählen auch ohne Traum</small><small>${roh(mondbild(phase(R.nachtDatum())))}${PHASEN[phase(R.nachtDatum())]}</small></span>${i('weiter')}</a>`;
}
const mitKindern = (id, l = alle()) => l.filter(t => merk(t).has('m:' + id));

/* ---------- Regal ---------- */
const fehltNoch = t => [!t.klarheit && 'Klarheit', !t.gefuehle.length && 'Gefühle', t.luzid === 'unklar' && 'Luzidität', t.luzid === 'luzid' && !t.kontrolle && 'Steuerung'].filter(Boolean);
// Selbst geschriebene Träume der letzten Woche, bei denen noch Angaben fehlen. Ihr Buch führt auf der Startseite direkt in den Editor.
const unfertig = t => !t.importiert && datum(t) >= R.tag(new Date(Date.now() - 7 * 864e5)) && fehltNoch(t).length > 0;
function buch(t, ohne, direkt) {
  const ort = R.bestaetigt(t).map(id => S.motive.get(id)).find(m => m?.typ === 'ort'), d = datum(t);
  const b = 44 + Math.min(18, Math.round(t.text.length / 45)), hoch = 122 + (parseInt(t.id.replace(/\D/g, '').slice(-3) || 0) * 7) % 34;
  return h`<a class="buch ${t.luzid === 'luzid' ? 'luzid' : ''}" href="${direkt && unfertig(t) ? `#/schreiben/${t.id}?mehr=1` : '#/traum/' + t.id}" style="--b:${b}px;--h:${hoch}px;${ort ? `--leder:${LEDER[ort.pos % LEDER.length]}` : ''}" aria-label="${titel(t, ohne)}, ${datumKurz(d)}${t.luzid === 'luzid' ? ', luzid' : ''}${direkt && unfertig(t) ? ', weiterschreiben' : ''}">${direkt && unfertig(t) ? i('feder') : ''}<i>${titel(t, ohne)}</i><small>${d.slice(8)}.${d.slice(5, 7)}.<br>${d.slice(0, 4)}</small></a>`;
}
function brett(name, l, ziel, ohne = [], max = 24, direkt = false) {
  const schild = h`<span class="schild">${name}<span class="n">${l.length.toLocaleString('de-DE')}</span>${ziel ? i('weiter') : ''}</span>`;
  return h`<section class="fach" data-kontext="${kontext(l)}"><div class="buecher">${l.slice(0, max).map(t => buch(t, ohne, direkt))}${l.length > max && ziel ? h`<a class="buch mehr" href="${ziel}" style="--h:130px" aria-label="Alle ${l.length} auf diesem Brett">+${l.length - max}</a>` : ''}</div>
    ${ziel ? h`<a class="brett" href="${ziel}" aria-label="Brett ${name} öffnen, ${traeumeText(l.length)}">${schild}</a>` : h`<div class="brett">${schild}</div>`}</section>`;
}
function regal(_, q) {
  const pfad = (q.get('p') || '').split(',').filter(k => k && kGibt(k)), o = q.get('o') || 'z', f = q.get('f') || '', monat = q.get('z') || '', bis = +q.get('n') || 10;
  const r = R.bretter(alle(), pfad, merk, S.motive), drin = r.drin.filter(t => datum(t).startsWith(monat));
  const mit = x => { const n = new URLSearchParams(q); for (const [k, v] of Object.entries(x)) v ? n.set(k, v) : n.delete(k); return '#/regal?' + n; };
  const m = pfad.length === 1 && pfad[0][0] === 'm' && !monat && S.motive.get(pfad[0].slice(2));
  let teile = [], filter = '', mehrDa = 0;
  if (o === 'zeit' && !monat) {
    const jahr = f.length === 4 ? f : '', map = new Map();
    for (const t of drin) if (datum(t).startsWith(jahr)) { const k = datum(t).slice(0, 7); map.has(k) ? map.get(k).push(t) : map.set(k, [t]); }
    const jahre = [...new Set(drin.map(t => datum(t).slice(0, 4)))];
    if (jahre.length > 1) filter = h`<div class="rollen">${[['', 'Alle Jahre'], ...jahre.map(j => [j, j])].map(([k, v]) => h`<a class="chip" href="${mit({ f: k, n: '' })}" data-ersetze aria-current="${jahr === k}" ${jahr === k ? roh('style="border-color:var(--y-champagner);color:var(--y-champagner)"') : ''}>${v}</a>`)}</div>`;
    teile = [...map].map(([k, l]) => brett(alsTag(k + '-01').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }), l, mit({ z: k, o: 'liste', f: '', n: '' }), pfad));
  } else if (o === 'z') {
    const art = k => k[0] === 'm' ? S.motive.get(k.slice(2)).typ : k[0] === 'g' ? 'gefuehl' : k[0] === 'p' ? 'mond' : 'klar';
    const wahl = [['', 'Alles'], ['paar', 'Verbindungen'], ...Object.entries(TYPEN).map(([k, v]) => [k, v[1]]), ['gefuehl', 'Gefühle'], ['klar', 'Klarheit'], ['mond', 'Mond']].filter(([k]) => !k || k === f || (k === 'paar' ? r.bretter.length > 1 : r.bretter.some(b => art(b.k) === k)));
    if (wahl.length > 2) filter = h`<div class="rollen">${wahl.map(([k, v]) => h`<a class="chip" href="${mit({ f: k, n: '' })}" data-ersetze ${f === k ? roh('aria-current="true" style="border-color:var(--y-champagner);color:var(--y-champagner)"') : ''}>${v}</a>`)}</div>`;
    if (f === 'paar') {
      const da = new Set(pfad.map(k => k.slice(2)));
      teile = [...R.zaehle(drin, S.motive).paare].filter(([k, n]) => n > 1 && !k.split('|').some(x => da.has(x))).sort((a, b) => b[1] - a[1]).map(([k]) => { const p = k.split('|').map(x => 'm:' + x); return () => brett(p.map(kName).join(' + '), drin.filter(t => p.every(x => R.bestaetigt(t).includes(x.slice(2)))), regalLink([...pfad, ...p]), [...pfad, ...p]); });
    } else teile = r.bretter.filter(b => f ? art(b.k) === f : b.k[0] === 'm').sort((a, b) => f === 'mond' ? a.k.localeCompare(b.k) : 0).map(b => () => brett(kName(b.k), b.traeume, regalLink([...pfad, b.k]), [...pfad, b.k]));
    if (!f && r.rest.length) teile.push(() => brett(pfad.length ? 'Ohne weitere Verbindung' : 'Noch ohne Schild', r.rest, null, pfad, 60));
  } else teile = drin.map(t => () => eintrag(t, m ? stelleVon(t, R.kinder(m.id, S.motive)) : '', pfad));
  const schritt = o === 'liste' ? bis * 3 : bis; mehrDa = teile.length - schritt;
  const stuecke = teile.slice(0, schritt).map(x => typeof x === 'function' ? x() : x);
  const ueberschrift = monat ? alsTag(monat + '-01').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }) : pfad.length ? pfad.map(kName).join(' + ') : 'Das Regal';
  return h`${m?.typ === 'ort' ? h`<div class="ausblick"><img src="${szene(m.bild)}" alt="" width="800" height="1000"></div>` : ''}${pfad.length || monat ? kopf('#/regal', m ? h`<a class="textlink" style="padding-right:10px" href="#/motiv/${m.id}">Raum bearbeiten</a>` : '') : ''}
    <div class="${m?.typ === 'ort' ? 'raumtitel' : ''}"><div><h1 tabindex="-1">${ueberschrift}</h1><p class="klein" style="margin-top:6px">${traeumeText(drin.length)}${drin.length > 1 ? `, ${datumKurz(datum(drin.at(-1)))} bis ${datumKurz(datum(drin[0]))}` : ''}</p></div></div>
    ${pfad.length > 1 || (pfad.length && monat) ? h`<div class="pfad" aria-label="Gewählte Zusammenhänge">${pfad.map(k => h`<a class="marke-weg" href="${mit({ p: pfad.filter(x => x !== k).join(','), n: '' })}" aria-label="${kName(k)} entfernen">${kName(k)}${i('zu')}</a>`)}</div>` : ''}
    ${m ? raumInfo(m, drin) : ''}
    ${alle().length ? h`<div class="segment mt" role="group" aria-label="Regal beschriften nach">${[['z', 'Zusammenhang'], ['zeit', 'Zeit'], ['liste', 'Liste']].map(([k, v]) => h`<button data-tu="weg" data-ziel="${mit({ o: k, f: '', n: '', z: '' })}" aria-pressed="${o === k}">${v}</button>`)}</div>` : ''}
    ${filter}${stuecke.length ? h`<div class="${o === 'liste' ? 'zeilen mt' : 'regal'}" ${o === 'liste' ? roh(`data-kontext="${kontext(drin)}"`) : ''}>${stuecke}</div>` : h`<p class="klein mt">${alle().length ? 'Auf diesem Brett steht noch nichts.' : 'Hier stehen bald deine Träume. Jedes bestätigte Motiv wird zur Beschriftung eines Bretts.'}</p>`}
    ${mehrDa > 0 ? h`<p class="mt"><button class="knopf leise" data-tu="mehrzeigen" data-ziel="${mit({ n: bis + 15 })}">Weitere anzeigen (${mehrDa.toLocaleString('de-DE')})</button></p>` : ''}`;
}
function raumInfo(m, drin) {
  const z = new Map();
  for (const t of drin) for (const id of R.bestaetigt(t)) if (S.motive.get(id)?.typ === 'person' && id !== m.id) z.set(id, (z.get(id) || 0) + 1);
  const wer = [...z].sort((a, b) => b[1] - a[1]).slice(0, 3);
  return h`${m.zeichen ? h`<p class="zeichen mt">${m.zeichen}</p><p class="klein">Dein Traumzeichen</p>` : ''}
    ${drin[0] ? h`<div class="mt">${eintrag(drin[0], stelleVon(drin[0], R.kinder(m.id, S.motive)), ['m:' + m.id])}</div>` : ''}
    ${wer.length ? h`<h3>Häufige Begleiter</h3><div class="reihe">${wer.map(([id, n]) => h`<a class="chip" href="${regalLink(['m:' + m.id, 'm:' + id])}">${S.motive.get(id).name}<span class="n">${n} von ${drin.length}</span></a>`)}</div>` : ''}`;
}

/* ---------- Traum lesen ---------- */
// Das Buch blättert genau durch die Auswahl, aus der es geöffnet wurde. Ohne Auswahl durch alle Träume.
const kontexte = new Map();
let lese = null, auswahlIds = null, leisteAn = true;
const kontext = (l, k = 'k' + kontexte.size) => { kontexte.set(k, l); return k; };
function buchSeite([id]) {
  const da = x => !!traum(x); let ids = auswahlIds?.includes(id) ? auswahlIds : null;
  if (!ids) { if (!da(id)) return palast(); ids = auswahlIds = alle().map(t => t.id); }
  if (!da(id)) { const k = ids.indexOf(id); id = ids.slice(k + 1).find(da) || ids.slice(0, k).findLast(da); if (!id) return palast(); history.replaceState(history.state, '', '#/traum/' + id); jetzt = location.hash; }
  ids = auswahlIds = ids.filter(da);
  document.body.className = 'liest';
  const nacht = merke.lies('papier', 'nacht') === 'nacht', gross = +merke.lies('leseschrift', 0) || 0;
  setze(h`<div class="lesebuch ${nacht ? 'nacht' : ''} g${gross}" id="buch" role="region" aria-label="Traumbuch"><p class="sr" id="buch-stand" aria-live="polite"></p>
    <div class="buchleiste oben"><button data-tu="zurueck" data-weg="#/regal" aria-label="Zurück">${i('zurueck')}</button><button data-tu="ausbuch" data-ziel="details" id="buch-details">Details</button><button data-tu="ausbuch" data-ziel="schreiben">Bearbeiten</button></div>
    <div class="buchleiste unten"><button data-tu="blaettern" data-r="-1" id="buch-vor" aria-label="Vorheriger Traum">${i('zurueck')}</button><button data-tu="leseschrift" aria-label="Schriftgröße ändern">Aa</button><button data-tu="papier">${nacht ? 'Tag' : 'Nacht'}</button><button data-tu="ton" aria-pressed="${merke.lies('ton') === '1'}">${merke.lies('ton') === '1' ? 'Ton an' : 'Ton aus'}</button><button data-tu="blaettern" data-r="1" id="buch-nach" aria-label="Nächster Traum">${i('weiter')}</button></div></div>`);
  lese = bucheOeffnen($('#buch'), {
    ids, id, ton: () => merke.lies('ton') === '1',
    hole: x => { const t = S.traeume.get(x), d = datum(t); return { datum: alsTag(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }), titel: titel(t), text: t.text, mond: mondbild(phase(d)), band: t.luzid === 'luzid' }; },
    leiste: an => zeigeLeiste(an ?? !leisteAn),
    gewechselt: x => { history.replaceState(history.state, '', '#/traum/' + x); jetzt = location.hash; buchStand(true); if (ab?.wartet) plane(500); },
  });
  zeigeLeiste(true); buchStand(); return null;
}
function zeigeLeiste(an) { leisteAn = an; $('#buch')?.classList.toggle('ohneleiste', !an); }
function buchStand(ansage) {
  const t = traum(lese.id); if (!t) return zeige(0);
  $('#buch-vor').disabled = !lese.k; $('#buch-nach').disabled = lese.k === lese.anzahl - 1;
  const n = R.vorschlaege(t, funde(t), S.motive).length; $('#buch-details').textContent = n ? `Details (${n})` : 'Details';
  if (ansage) $('#buch-stand').textContent = `${titel(t)}, ${lese.k + 1} von ${lese.anzahl}`;
}
function traumSeite([id]) {
  const t = traum(id); if (!t) return palast();
  const f = funde(t), fest = new Set(R.bestaetigt(t)), vor = R.vorschlaege(t, f, S.motive), offen = new Map(vor.map(x => [x.id, x]));
  let pos = 0; const text = [];
  for (const x of f) {
    if (x.von < pos || !(fest.has(x.id) || offen.has(x.id))) continue;
    text.push(h`${t.text.slice(pos, x.von)}`, fest.has(x.id) ? h`<a class="fund" href="${regalLink(['m:' + x.id])}">${t.text.slice(x.von, x.bis)}</a>` : h`<mark class="offen">${t.text.slice(x.von, x.bis)}</mark>`); pos = x.bis;
  }
  text.push(h`${t.text.slice(pos)}`);
  const l = alle(), n = S.naechte.get(t.nacht), woerter = [...new Map(tokens(t).filter(x => /^\p{Lu}/u.test(x.roh) && x.w.length > 2 && !index().has(x.w) && !FUELL.has(x.w)).map(x => [x.w, x.roh])).values()].slice(0, 24);
  const fehlt = fehltNoch(t);
  const nah = R.verwandte(t, l, merk);
  return h`${kopf('#/regal', h`<a class="textlink" style="padding-right:10px" href="#/schreiben/${t.id}">Bearbeiten</a>`)}
    <p class="klein">${datumLang(datum(t))}${t.importiert && uhr(t.zeit) === '06:00' ? '' : `, ${uhr(t.zeit)} Uhr`}</p><h1 tabindex="-1" style="margin-top:6px">${titel(t)}</h1>
    <div class="angaben">${LUZID[t.luzid] ? h`<a class="${t.luzid === 'luzid' ? 'blau' : ''}" ${t.luzid === 'luzid' ? roh(`href="${regalLink(['k:luzid'])}"`) : ''}>${LUZID[t.luzid]}</a>` : ''}${t.luzid === 'luzid' && t.kontrolle ? h`<span>Gesteuert: ${steuerText(t.kontrolle)}</span>` : ''}${t.klarheit ? h`<span>Erinnerung: ${KLARHEIT[t.klarheit]}</span>` : ''}${t.gefuehle.map(g => h`<a href="${regalLink(['g:' + g])}">${g}</a>`)}<a href="${regalLink(['p:' + phase(datum(t))])}">${roh(mondbild(phase(datum(t))))}${PHASEN[phase(datum(t))]}</a>${n?.versuche.map(v => h`<a href="#/nacht/${n.datum}">${v.technik} um ${v.zeit}</a>`)}</div>
    <p class="traumtext">${text}</p>
    ${t.notiz ? h`<h3>Notiz</h3><p class="klein" style="white-space:pre-wrap">${t.notiz}</p>` : ''}
    ${fehlt.length ? h`<p class="mt"><a class="textlink" href="#/schreiben/${t.id}?mehr=1">${fehlt.join(', ')} nachtragen</a></p>` : ''}
    <h2>Verknüpft mit</h2><div class="reihe">${[...fest].filter(x => S.motive.has(x)).map(x => h`<span class="doppel"><a href="${regalLink(['m:' + x])}">${S.motive.get(x).name}</a><button data-tu="loesen" data-t="${t.id}" data-m="${x}" aria-label="${S.motive.get(x).name} lösen">${i('zu')}</button></span>`)}<button class="chip" data-tu="motivneu" data-t="${t.id}">+ Motiv</button></div>
    ${vor.length ? h`<h3>Im Text gefunden</h3>${vor.map(x => prueffall(t, x))}` : ''}
    ${woerter.length ? h`<details class="mehr mt" ${fest.size ? '' : roh('open')}><summary>Wörter aus diesem Traum aufnehmen${i('runter')}</summary><div class="reihe" style="padding-bottom:14px">${woerter.map(w => h`<button class="chip" data-tu="motivneu" data-t="${t.id}" data-wort="${w}">${w}</button>`)}</div></details>` : ''}
    ${nah.length ? h`<h2>Von hier aus weiter</h2><div class="zeilen">${nah.map(x => h`<a class="zeile" href="#/traum/${x.t.id}"><span>${x.gemeinsam.map(kName).join(' + ')}<small>${datumKurz(datum(x.t))}. ${anfang(x.t.text, 80)}</small></span>${i('weiter')}</a>`)}</div>` : ''}
    ${t.deutung ? h`<h2>Deutung</h2><p class="klein" style="white-space:pre-wrap">${t.deutung}</p>` : ''}
    <div class="reihe mt" style="margin-top:32px"><button class="knopf" data-tu="lesen" data-t="${t.id}">Im Buch lesen</button><button class="knopf leise" data-tu="gpt" data-t="${t.id}">Für ChatGPT kopieren</button><button class="knopf leise" data-tu="deutung" data-t="${t.id}">${t.deutung ? 'Deutung ändern' : 'Deutung einfügen'}</button>${durch(t) ? '' : h`<button class="knopf leise" data-tu="umzug" data-t="${t.id}">${t.privat ? 'Zurück ins Regal' : 'In den verborgenen Raum'}</button>`}</div>${durch(t) ? h`<p class="klein mt">Verborgen, weil der ganze Raum <a href="#/motiv/${durch(t).id}" style="text-decoration:underline">${durch(t).name}</a> verborgen ist.</p>` : ''}`;
}
const FUELL = new Set('ich dann der die das ein eine mein meine mehr alles überall und aber wir mir mich als wie was wo wer wenn weil neben unter über beim nur'.split(' '));
const prueffall = (t, f, mitDatum) => h`<div class="prueffall"><span class="klein">${S.motive.get(f.id).name}${mitDatum ? h`, <a href="#/traum/${t.id}" style="text-decoration:underline">${datumKurz(datum(t))}</a>` : ''}${f.unsicher ? h` · <span class="blau">unsicher, bitte genau lesen</span>` : ''}</span><q>${ausschnitt(t.text, f.von, f.bis)}</q><div class="zwei"><button class="knopf leise" data-tu="pruefe" data-t="${t.id}" data-m="${f.id}" data-ja="1">Bestätigen</button><button class="knopf leise" data-tu="pruefe" data-t="${t.id}" data-m="${f.id}">Verwerfen</button></div></div>`;
const mitLink = (t, f, status) => ({ ...t, links: [...t.links.filter(l => l.motiv !== f.id), { motiv: f.id, status, stelle: t.text.slice(f.von, f.bis) }] });

function pruefen(_, q) {
  const nur = q.get('m'), l = offene().filter(x => !nur || x.f.id === nur), klar = l.filter(x => !x.f.unsicher);
  return h`${kopf()}<h1 tabindex="-1">${nur && motiv(nur) ? S.motive.get(nur).name + ' prüfen' : 'Fundstellen prüfen'}</h1><p class="klein" style="margin-top:8px">${l.length ? zahl(l.length, 'Stelle', 'Stellen') + (l.length - klar.length ? `, davon ${l.length - klar.length} unsicher. Unsichere bestätigst du immer einzeln.` : '') : 'Alles geprüft.'}</p>
    ${klar.length > 1 ? h`<button class="knopf mt" data-tu="alleklar" data-m="${nur || ''}">${klar.length} eindeutige bestätigen</button>` : ''}
    <div class="mt">${l.slice(0, 30).map(x => prueffall(x.t, x.f, true))}</div>${l.length > 30 ? h`<p class="klein">Die nächsten Stellen rücken nach, sobald du hier entschieden hast.</p>` : ''}`;
}

/* ---------- Verborgener Raum ---------- */
// Tür: Überschrift im Palast gedrückt halten, dann Passwort. Nichts in der normalen Ansicht weist auf den Inhalt hin.
const RAUM_FRIST = 6e4; // so lange darf die App im Hintergrund sein, bevor der Raum zugeht
const raumSchloss = () => S.schloss.get('raum')?.schloss;
// Kein echtes Passwortfeld, damit der Schlüsselbund weder das Palastpasswort überschreibt noch dieses hier von selbst einsetzt.
const geheimFeld = (id, name) => h`<input class="feld geheim" type="text" id="${id}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="${name}" aria-label="${name}" required>`;
function raumFrage() {
  if (S.demo) return raumWechsel(true);
  oeffneBlatt(h`<h2 id="blatt-titel">Verborgener Raum</h2><form id="raumform" class="stapel">${raumSchloss() ? h`<p class="klein">Öffnet sich mit dem Passwort für diesen Raum. Vergessen? Dein Wiederherstellungscode passt auch.</p>${geheimFeld('raumpw', 'Passwort des Raums')}` : h`<p class="klein">Öffnet sich mit dem Passwort deines Palasts. Drinnen kannst du in den Einstellungen ein eigenes vergeben.</p><input class="feld" type="password" id="raumpw" autocomplete="current-password" placeholder="Passwort" aria-label="Passwort" required>`}<p class="fehlertext" id="fehler" role="alert"></p><div class="zwei"><button type="button" class="knopf leise" data-tu="blattzu">Abbrechen</button><button class="knopf">Öffnen</button></div></form>`);
}
function raumWechsel(an) {
  if (!S || S.raum === an) return;
  if (ed) schliesseEntwurf();
  S.raum = an; frisch(); rollstand.clear(); auswahlIds = null; sf = leereSuche(); im = null; geh('#/', true); rollstand.clear();
}
const umgezogen = t => { melde(t.privat ? 'Liegt jetzt im verborgenen Raum' : 'Steht jetzt wieder im Regal'); if (t.privat) raumHinweis(); };
function raumHinweis() {
  if (merke.lies('raumhinweis') || S.raum) return; merke.setze('raumhinweis', '1');
  oeffneBlatt(h`<h2 id="blatt-titel">So kommst du hinein</h2><p>Halte im Palast die Überschrift „Gedankenpalast“ kurz gedrückt und gib dein Passwort ein. Dieser Hinweis erscheint nur einmal.</p><button class="knopf mt" data-tu="blattzu">Verstanden</button>`);
}
let halten = null;
const lassLos = () => { clearTimeout(halten?.t); halten = null; };
document.addEventListener('pointerdown', ev => { lassLos(); if (S && !S.raum && !ev.button && ev.target.closest('#palasttitel')) halten = { x: ev.clientX, y: ev.clientY, t: setTimeout(() => { halten = null; if (S && !blatt.open) raumFrage(); }, 650) }; });
document.addEventListener('pointermove', ev => { if (halten && Math.hypot(ev.clientX - halten.x, ev.clientY - halten.y) > 12) lassLos(); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, lassLos);
document.addEventListener('contextmenu', ev => { if (ev.target.closest('#palasttitel')) ev.preventDefault(); });

/* ---------- Editor ---------- */
const vonListe = () => /^#\/(?!$|neu|schreiben)/.test(history.state?.von || '');
let ed = null; // { t, nacht, neu, timer, alterText }
function editor([id], q) {
  const alt = id && traum(id);
  if (id && !alt) return palast();
  const heute = q.get('nacht') || R.nachtDatum();
  const t = alt ? { ...alt } : { id: K.neueId(), art: 'traum', nacht: null, titel: '', text: '', zeit: new Date().toISOString(), geaendert: null, klarheit: null, luzid: 'unklar', kontrolle: null, gefuehle: [], notiz: '', deutung: '', links: [], ...(S.raum && { privat: true }) };
  ed = { t, durch: !!alt && !!durch(alt), datum: alt ? datum(alt) : heute, neu: !alt, alterText: t.text };
  setze(h`<div class="editorkopf"><button class="textlink" data-tu="fertig">Fertig</button><span id="status" role="status">${alt ? 'Gespeichert' : S.demo ? 'Beispiel, wird nicht gespeichert' : 'Bereit'}</span></div>
    <h1 class="sr" tabindex="-1">Traum festhalten</h1><textarea id="text" aria-label="Traum" placeholder="Drei Stichwörter genügen." autocapitalize="sentences">${t.text}</textarea>
    <details class="mehr mt" ${q.get('mehr') ? roh('open') : ''}><summary>Am Morgen ergänzen${i('runter')}</summary>
      <fieldset class="frage"><legend>War der Traum luzid?</legend>${auswahl('luzid', LUZID, t.luzid, 'raster')}</fieldset>
      <div class="frage steuern" id="steuern" ${t.luzid === 'luzid' ? '' : roh('hidden')}>${steuerung(t.kontrolle)}</div>
      <fieldset class="frage"><legend>Wie klar ist die Erinnerung?</legend>${auswahl('klarheit', { 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' }, t.klarheit)}<p class="klein" id="klarheit-text" style="margin-top:8px">${KLARHEIT[t.klarheit] || '1 nur ein Gefühl, 5 wie echt'}</p></fieldset>
      <fieldset class="frage"><legend>Gefühle</legend><div class="reihe">${GEFUEHLE.map(g => h`<button type="button" class="chip" data-tu="gefuehl" data-wert="${g}" aria-pressed="${t.gefuehle.includes(g)}">${g}</button>`)}</div></fieldset>
      <div class="frage"><label for="f-datum">Morgen des Aufwachens</label><input class="feld" type="date" id="f-datum" data-feld="datum" value="${ed.datum}"></div>
      <div class="frage"><label for="f-titel">Titel, wenn du magst</label><input class="feld" id="f-titel" data-feld="titel" value="${t.titel}" autocomplete="off"></div>
      <div class="frage"><label for="f-notiz">Notiz</label><textarea class="feld" id="f-notiz" data-feld="notiz">${t.notiz}</textarea></div>
      <div class="schalterzeile frage"><span>Nur im verborgenen Raum<small class="klein">${ed.durch ? `Über den Raum ${durch(t).name} verborgen` : 'Verschwindet aus Regal, Suche und Mustern'}</small></span><button type="button" class="schalter" role="switch" data-tu="privat" ${ed.durch ? roh('disabled') : ''} aria-checked="${!!t.privat || ed.durch}" aria-label="Nur im verborgenen Raum"></button></div>
      <div class="reihe"><button class="knopf leise" data-tu="weiterer">Weiterer Traum dieser Nacht</button><a class="knopf leise" id="zur-nacht" href="#/nacht/${ed.datum}">Technik eintragen</a>${alt ? h`<button class="knopf fehler" data-tu="traumweg" data-t="${t.id}">Traum löschen</button>` : ''}</div></details>
    <button class="knopf sichern" data-tu="speichern">Speichern</button>`);
  passeAn(); return null;
}
// Der Regler gilt erst als Angabe, wenn er berührt wurde. Bis dahin steht er blass in der Mitte oder auf der alten Angabe in Worten.
function steuerung(k) {
  const da = typeof k === 'number', wert = da ? k : { keine: 1, viel: 9 }[k] || 5;
  return h`<div class="reglerkopf"><label for="steuer">Wie gut konntest du ihn steuern?</label><output id="steuer-text" for="steuer">${steuerText(k)}</output></div>
    <input type="range" class="regler ${da ? '' : 'leer'}" id="steuer" min="1" max="10" step="1" value="${wert}" style="--p:${(wert - 1) / 9}" aria-valuetext="${steuerText(k) || 'Noch keine Angabe'}"><div class="reglerfuss klein"><span>Gar nicht</span><span>Volle Kontrolle</span></div>`;
}
function stelleSteuerung(e) {
  const k = +e.value; e.classList.remove('leer'); e.style.setProperty('--p', (k - 1) / 9); e.setAttribute('aria-valuetext', steuerText(k)); $('#steuer-text').textContent = steuerText(k);
  if (ed.t.kontrolle !== k) { ed.t = { ...ed.t, kontrolle: k }; geschrieben(); }
}
function passeAn() { const f = $('#text'); if (f && !CSS.supports('field-sizing', 'content')) { f.style.height = 'auto'; f.style.height = f.scrollHeight + 'px'; } }
function status(s, warnung) { const e = $('#status'); if (e) { e.textContent = s; e.classList.toggle('warnung', !!warnung); } }
function geschrieben(sofort) { if (!ed) return; status('Speichert …'); clearTimeout(ed.timer); if (sofort) return sichereEntwurf(); ed.timer = setTimeout(sichereEntwurf, 220); }
async function sichereEntwurf(e = ed, ende) {
  if (!e || !S) return;
  clearTimeout(e.timer); e.timer = null;
  if (e.neu && !e.t.text.trim()) { status('Bereit'); return; }
  const mit = [];
  let n = [...S.naechte.values()].find(x => x.datum === e.datum) || e.nachtObj;
  if (!n || n.datum !== e.datum) { n = e.nachtObj = neueNacht(e.datum); }
  if (!S.naechte.has(n.id) || n.ohne) { n = e.nachtObj = { ...n, ohne: false }; mit.push(n); }
  e.t = { ...e.t, nacht: n.id, geaendert: !e.neu && e.t.text !== e.alterText ? new Date().toISOString() : e.t.geaendert };
  if (ende) { e.t.links = pflege(e.t); if (e.durch && !R.istVerborgen(e.t, S.motive)) e.t.privat = true; }
  const stand = e.t;
  if (e.neu && !e.angelegt) { e.angelegt = true; if (ed === e) { history.replaceState(null, '', '#/schreiben/' + e.t.id); jetzt = location.hash; } }
  try { await sichere([...mit, stand]); if (ed === e && e.t === stand && !e.timer) status(S?.demo ? 'Beispiel, wird nicht gespeichert' : 'Gespeichert ' + uhr(Date.now())); }
  catch (x) { status('Nicht gespeichert. Text bitte kopieren.', true); throw x; }
}
// Beim Verlassen: letzten Stand sichern und Fundstellen am fertigen Text abgleichen
function schliesseEntwurf() { const e = ed; ed = null; if (!e) return Promise.resolve(); return sichereEntwurf(e, true).catch(() => melde('Der letzte Stand konnte nicht gespeichert werden.')); }
const neueNacht = d => ({ id: K.neueId(), art: 'nacht', datum: d, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, versuche: [], ohne: false, schlaf: null });

function nachtSeite([d]) {
  if (!/^\d{4}-\d\d-\d\d$/.test(d || '')) d = R.nachtDatum();
  const n = [...S.naechte.values()].find(x => x.datum === d), l = alle().filter(t => datum(t) === d);
  return h`${kopf()}<p class="klein">Nacht auf</p><h1 tabindex="-1">${datumLang(d)}</h1><h2>Technik</h2>
    ${n?.versuche.length ? h`<div class="zeilen" style="margin-bottom:20px">${n.versuche.map((v, k) => h`<div class="zeile"><span>${v.technik}<small>${v.zeit} Uhr</small></span><button class="nackt" data-tu="versuchweg" data-d="${d}" data-k="${k}" aria-label="${v.technik} um ${v.zeit} entfernen">${i('zu')}</button></div>`)}</div>` : ''}
    <div class="stapel">${auswahl('technik', Object.fromEntries(TECHNIKEN.map(x => [x, x])), 'MILD')}<label class="klein">Uhrzeit<input class="feld" type="time" id="versuch-zeit" value="${uhr(Date.now())}" style="margin-top:6px"></label><button class="knopf" data-tu="versuch" data-d="${d}">Versuch eintragen</button></div>
    <h2>Erinnerung</h2>${l.length ? h`<div class="zeilen">${l.map(t => eintrag(t))}</div>` : h`<div class="schalterzeile"><span>Kein Traum erinnert</span><button class="schalter" role="switch" data-tu="ohne" data-d="${d}" aria-checked="${!!n?.ohne}" aria-label="Kein Traum erinnert"></button></div>`}
    <p class="mt"><button class="knopf leise" data-tu="neu" data-nacht="${d}">${l.length ? 'Weiteren Traum schreiben' : 'Doch einen Traum schreiben'}</button></p>`;
}

/* ---------- Motive ---------- */
function motivSeite([id]) {
  const m = motiv(id); if (!m) return palast();
  const unter = R.kinder(id, S.motive), andere = motivListe().sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return h`${kopf(regalLink(['m:' + id]))}<h1 tabindex="-1">${m.name}</h1><form id="motivform" data-id="${id}" class="mt">
    <div class="frage"><label for="m-name">Name auf dem Schild</label><input class="feld" id="m-name" value="${m.name}" required autocomplete="off"></div>
    <fieldset class="frage"><legend>Art</legend>${auswahl('typ', Object.fromEntries(Object.entries(TYPEN).map(([k, v]) => [k, v[0]])), m.typ, 'raster')}</fieldset>
    <div class="frage"><label for="m-var">Weitere Schreibweisen</label><textarea class="feld" id="m-var" placeholder="eine pro Zeile" autocapitalize="off">${m.varianten.join('\n')}</textarea><p class="klein" style="margin-top:6px">Gebeugte Formen gehören hierher, zum Beispiel „alten Wohnung“.</p></div>
    <div class="frage"><label for="m-zeichen">Traumzeichen</label><textarea class="feld" id="m-zeichen" placeholder="Wenn ich hier bin, frage ich mich, wie ich hierhergekommen bin.">${m.zeichen}</textarea><div class="schalterzeile"><span>Abends im Palast zeigen</span><button type="button" class="schalter" role="switch" id="m-favorit" data-tu="schalte" aria-checked="${!!m.favorit}" aria-label="Abends im Palast zeigen"></button></div></div>
    <div class="frage"><label for="m-ober">Gehört zum Oberbegriff</label><select class="feld" id="m-ober"><option value="">Keiner</option>${andere.filter(x => !unter.has(x.id)).map(x => h`<option value="${x.id}" ${m.ober === x.id ? roh('selected') : ''}>${x.name}</option>`)}</select></div>
    ${m.typ === 'ort' ? h`<fieldset class="frage"><legend>Tür</legend><div class="bilderwahl" data-name="bild">${TUEREN.map((n, k) => h`<button type="button" data-tu="waehle" data-wert="${k}" aria-pressed="${m.bild === k}" aria-label="${n}">${roh(tuer(k))}</button>`)}</div></fieldset>` : ''}
    <div class="frage"><div class="schalterzeile"><span>Nur im verborgenen Raum<small class="klein">${mitKindern(id).length ? `${traeumeText(mitKindern(id).length)} mit diesem Schild ${mitKindern(id).length === 1 ? 'verschwindet' : 'verschwinden'} dann überall aus der normalen Ansicht, auch aus anderen Räumen.` : 'Träume mit diesem Schild erscheinen dann nur dort.'}</small></span><button type="button" class="schalter" role="switch" id="m-privat" data-tu="schalte" aria-checked="${!!m.privat}" aria-label="Nur im verborgenen Raum"></button></div></div>
    <button class="knopf">Speichern</button></form>
    <h2>Ordnen</h2><div class="reihe"><button class="knopf leise" data-tu="schiebe" data-m="${id}" data-um="-1">Nach vorn</button><button class="knopf leise" data-tu="schiebe" data-m="${id}" data-um="1">Nach hinten</button><span class="klein">Platz ${nachbarn(m).indexOf(m) + 1} von ${nachbarn(m).length}</span></div>
    ${andere.length > 1 ? h`<div class="frage mt"><label for="m-ziel">Mit einem anderen Raum zusammenführen</label><select class="feld" id="m-ziel"><option value="">Raum wählen</option>${andere.filter(x => x.id !== id).map(x => h`<option value="${x.id}">${x.name}</option>`)}</select><button class="knopf leise" style="margin-top:10px" data-tu="fuehre" data-m="${id}">Zusammenführen</button></div>` : ''}
    <button class="knopf fehler mt" data-tu="motivweg" data-m="${id}">Motiv löschen</button>`;
}
function motivDialog(tid, wort) {
  oeffneBlatt(h`<h2 id="blatt-titel">${wort ? '„' + wort + '“ aufnehmen' : 'Motiv hinzufügen'}</h2><form id="motivneu" data-t="${tid || ''}" data-wort="${wort || ''}" class="stapel">
    <label class="klein">Name auf dem Schild<input class="feld" id="neu-name" value="${wort || ''}" list="motivnamen" autocomplete="off" required style="margin-top:6px"></label><datalist id="motivnamen">${motivListe().map(m => h`<option value="${m.name}">`)}</datalist>
    <fieldset class="frage" style="margin:0"><legend class="klein">Art</legend>${auswahl('typ', Object.fromEntries(Object.entries(TYPEN).map(([k, v]) => [k, v[0]])), wort && /en$/.test(wort) ? 'handlung' : 'symbol', 'raster')}</fieldset>
    ${wort && S.motive.size ? h`<label class="klein">Oder andere Schreibweise von<select class="feld" id="neu-zu" style="margin-top:6px"><option value="">Eigenes Motiv</option>${motivListe().sort((a, b) => a.name.localeCompare(b.name, 'de')).map(m => h`<option value="${m.id}">${m.name}</option>`)}</select></label>` : ''}
    <div class="zwei"><button type="button" class="knopf leise" data-tu="blattzu">Abbrechen</button><button class="knopf">Aufnehmen</button></div></form>`);
}
async function nimmAuf(form) {
  const tid = form.dataset.t, wort = form.dataset.wort, name = $('#neu-name').value.trim(), t = traum(tid), zu = $('#neu-zu')?.value;
  if (!R.zerlege(name).length) return melde('Der Name braucht mindestens ein Wort.');
  const nun = new Date().toISOString(), gleich = [...S.motive.values()].find(m => [m.name, ...m.varianten].some(v => R.wort(v) === R.wort(name)));
  let m = S.motive.get(zu) || gleich, neu = false;
  if (m) { if (wort && ![m.name, ...m.varianten].some(v => R.wort(v) === R.wort(wort))) { m = { ...m, varianten: [...m.varianten, wort], seit: nun, rueckwirkend: false }; neu = true; } }
  else {
    const typ = gewaehlt(form, 'typ'), benutzt = new Set(motivListe('ort').map(x => x.bild)), frei = TUEREN.findIndex((_, k) => !benutzt.has(k)), alle = [...S.motive.values()];
    m = { id: K.neueId(), art: 'motiv', typ, name, varianten: [], ober: null, bild: frei < 0 ? alle.length % TUEREN.length : frei, zeichen: '', favorit: false, pos: alle.reduce((a, x) => Math.max(a, x.pos), -1) + 1, seit: nun, rueckwirkend: false }; neu = true;
  }
  const objekte = [m];
  if (t) { const f = R.finde(tokens(t), R.baueIndex([m]))[0]; objekte.push({ ...t, links: [...t.links.filter(l => l.motiv !== m.id), { motiv: m.id, status: 'bestaetigt', stelle: f ? t.text.slice(f.von, f.bis) : '', hand: !f }] }); }
  await sichere(objekte); blatt.close(); zeige(scrollY);
  if (neu) bieteRueckwirkend(m.id); else melde(`Mit ${m.name} verknüpft`);
}
function bieteRueckwirkend(id) {
  const m = S.motive.get(id), l = alle().filter(t => !t.links.some(x => x.motiv === id) && funde(t).some(f => f.id === id));
  if (!l.length || m.rueckwirkend) return melde(`${m.name} hat jetzt ein eigenes Brett`);
  oeffneBlatt(h`<h2 id="blatt-titel">${m.name} steht auch in ${zahl(l.length, 'anderem Traum', 'anderen Träumen')}</h2><p class="klein">Du kannst die Stellen durchsehen und bestätigen. Ohne Prüfung wird nichts zugeordnet.</p><div class="zwei mt"><button class="knopf leise" data-tu="blattzu">Nur künftige</button><button class="knopf" data-tu="rueckwirkend" data-m="${id}">Stellen prüfen</button></div>`);
}
const gewaehlt = (el, name) => el.querySelector(`[data-name="${name}"] [aria-pressed="true"]`)?.dataset.wert;

/* ---------- Muster ---------- */
const ZEITRAUM = { 30: '30 Tage', 365: '1 Jahr', alles: 'Alles' };
function imZeitraum(z) { if (z === 'alles') return alle(); const ab = R.tag(new Date(Date.now() - z * 864e5)); return alle().filter(t => datum(t) >= ab); }
const PLATZ = [[180, 168], [78, 92], [288, 88], [66, 238], [296, 246], [182, 40], [176, 300], [300, 338]];
function muster(_, q) {
  const z = ZEITRAUM[q.get('z')] ? q.get('z') : 'alles', art = q.get('a') || 'sterne', ober = q.get('b') === '1', l = imZeitraum(z), { einzeln, paare } = R.zaehle(l, S.motive, ober, meistDrin());
  const rang = [...einzeln].sort((a, b) => b[1] - a[1] || S.motive.get(a[0]).name.localeCompare(S.motive.get(b[0]).name, 'de')), wahl = einzeln.has(q.get('s')) ? q.get('s') : null, stern = rang.slice(0, 8);
  if (wahl && !stern.some(([x]) => x === wahl)) stern[7] = [wahl, einzeln.get(wahl)];
  const mit = x => { const n = new URLSearchParams(q); for (const [k, v] of Object.entries(x)) v ? n.set(k, v) : n.delete(k); return '#/muster?' + n; };
  const n = (a, b) => paare.get(R.paar(a, b)) || 0, max = stern[0]?.[1] || 1, pmax = Math.max(1, ...stern.flatMap(([a], x) => stern.slice(x + 1).map(([b]) => n(a, b))));
  const kand = R.kandidaten(l.map(t => ({ tokens: tokens(t) })), index(), l.length < 12 ? 2 : 3, nurDrin()).slice(0, 8);
  const zeitText = z === 'alles' ? 'gesamter Zeitraum' : 'letzte ' + ZEITRAUM[z].replace('1 Jahr', '12 Monate');
  let bild = '';
  if (!stern.length) bild = h`<p class="mt klein">Hier erscheinen deine ersten bestätigten Motive als Sterne. Je mehr Träume ein Motiv teilen, desto größer wird sein Stern.</p>`;
  else if (art === 'sterne') bild = h`<svg class="himmel" viewBox="0 0 360 390" role="group" aria-label="Sternbild der häufigsten Motive">${stern.flatMap(([a], x) => stern.slice(x + 1).map(([b], y) => { const k = n(a, b), [p, r] = [PLATZ[x], PLATZ[x + y + 1]]; return k ? h`<line x1="${p[0]}" y1="${p[1]}" x2="${r[0]}" y2="${r[1]}" stroke-width="${(.6 + 3.4 * k / pmax).toFixed(1)}" opacity="${wahl ? (a === wahl || b === wahl ? .85 : .06) : (.14 + .5 * k / pmax).toFixed(2)}"/>` : ''; }))}
    ${stern.map(([id, k], x) => { const [cx, cy] = PLATZ[x], r = 6 + 15 * Math.sqrt(k / max), name = S.motive.get(id).name; return h`<a href="${mit({ s: wahl === id ? '' : id })}" data-ersetze class="${wahl && wahl !== id && !n(wahl, id) ? 'matt' : ''}" aria-label="${name}, ${traeumeText(k)}"><circle class="ziel" cx="${cx}" cy="${cy}" r="30" fill="transparent"/><circle cx="${cx}" cy="${cy}" r="${r * 1.9}" fill="${wahl === id ? '#F3D6AC' : '#ADBEF6'}" opacity=".12"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${wahl === id ? '#F3D6AC' : '#F4EEE4'}"/><text x="${cx}" y="${cy + r + 19}">${name.length > 17 ? name.slice(0, 16) + '…' : name}</text><text class="z" x="${cx}" y="${cy + r + 35}">${wahl && wahl !== id ? (n(wahl, id) ? n(wahl, id) + ' gemeinsam' : '') : k}</text></a>`; })}</svg>`;
  else bild = h`<div class="zeilen mt">${rang.map(([id, k]) => h`<a class="zeile" href="${mit({ s: id, a: 'liste' })}" data-ersetze><span>${S.motive.get(id).name}<small>${TYPEN[S.motive.get(id).typ][0]}</small></span><b>${k} von ${l.length}</b></a>`)}</div>
    ${paare.size ? h`<h2>Gemeinsam</h2><div class="zeilen">${[...paare].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => { const [a, b] = k.split('|'); return h`<a class="zeile" href="${regalLink(['m:' + a, 'm:' + b])}"><span>${S.motive.get(a).name} + ${S.motive.get(b).name}</span><b>${v} von ${l.length}</b></a>`; })}</div>` : ''}`;
  return h`<h1 tabindex="-1">Muster</h1><p class="klein" style="margin-top:6px">${traeumeText(l.length)}, ${zeitText}</p>
    <div class="segment mt" role="group" aria-label="Zeitraum">${Object.entries(ZEITRAUM).map(([k, v]) => h`<button data-tu="weg" data-ziel="${mit({ z: k })}" aria-pressed="${z === k}">${v}</button>`)}</div>
    <div class="reihe" style="margin-top:12px"><button class="chip" data-tu="weg" data-ziel="${mit({ a: art === 'sterne' ? 'liste' : '' })}">${art === 'sterne' ? 'Als Liste' : 'Als Sterne'}</button>${[...S.motive.values()].some(m => m.ober) ? h`<button class="chip" data-tu="weg" data-ziel="${mit({ b: ober ? '' : '1', s: '' })}" aria-pressed="${ober}">Oberbegriffe bündeln</button>` : ''}</div>
    ${wahl && art === 'liste' ? sternDetail(wahl, l, einzeln, paare, zeitText, ober) : ''}${bild}${wahl && art !== 'liste' ? sternDetail(wahl, l, einzeln, paare, zeitText, ober) : ''}
    ${kand.length ? h`<h2>Kehrt wieder, hat aber noch kein Schild</h2><div class="reihe">${kand.map(k => h`<button class="chip" data-tu="motivneu" data-wort="${k.roh}">${k.roh}<span class="n">${k.n}</span></button>`)}</div>` : ''}${l.length ? mondTeil(l) : ''}`;
}
function mondTeil(l) {
  const je = PHASEN.map((name, p) => { const d = l.filter(t => phase(datum(t)) === p), v = R.luzidVergleich(d, () => true).mit; return { name, p, n: d.length, v }; }), alleL = je.reduce((a, x) => a + x.v.luzid, 0);
  return h`<h2>Mondphasen</h2><p class="klein">Berechnet aus dem Datum der Nacht. Neu-, Halb- und Vollmond zählen nur am genauen Tag, deshalb stehen dort weniger Träume.</p><div class="zeilen mt">${je.map(x => { const innen = h`<span>${roh(mondbild(x.p))}${x.name}<small>${x.v.bekannt ? `${x.v.luzid} von ${x.v.bekannt} luzid` : 'Keine Angabe zur Luzidität'}</small></span><b>${traeumeText(x.n)}</b>`; return x.n ? h`<a class="zeile" href="${regalLink(['p:' + x.p])}">${innen}</a>` : ''; })}</div>
    ${alleL < 40 ? h`<p class="klein" style="margin-top:10px">${zahl(alleL, 'luzider Traum ist', 'luzide Träume sind')} noch zu wenig, um einen Zusammenhang mit dem Mond zu erkennen.</p>` : ''}`;
}
function sternDetail(id, l, einzeln, paare, zeitText, ober) {
  const m = S.motive.get(id), hat = ober ? t => merk(t).has('m:' + id) : t => R.bestaetigt(t).includes(id), hier = l.filter(hat), samt = ober ? 0 : mitKindern(id, l).length, v = R.luzidVergleich(l, hat), nb = [...paare].filter(([k]) => k.split('|').includes(id)).map(([k, n]) => [k.split('|').find(x => x !== id), n]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const unb = v.mit.unbekannt + v.ohne.unbekannt;
  return h`<h2>${m.name}</h2><p class="klein">${hier.length} von ${traeumeText(l.length)}, ${zeitText}${samt > hier.length ? `. Mit allen Unterbegriffen sind es ${samt}.` : ''}</p>
    ${nb.length ? h`<div class="reihe" style="margin:14px 0 20px">${nb.map(([x, n]) => h`<a class="chip" href="${regalLink(['m:' + id, 'm:' + x])}">${S.motive.get(x).name}<span class="n">${n} von ${einzeln.get(id)}</span></a>`)}</div>` : ''}
    ${v.mit.bekannt && v.ohne.bekannt ? h`<p class="vergleich">${v.mit.luzid} von ${v.mit.bekannt} Träumen mit ${m.name} waren luzid, gegenüber ${v.ohne.luzid} von ${v.ohne.bekannt} ohne.</p><p class="klein">${unb ? `Bei ${unb} ist es offen, verschwommen oder nur ein Verdacht, sie zählen hier nicht mit. ` : ''}Das zeigt ein Zusammentreffen, keine Ursache.</p>` : ''}
    <h3>Fundstellen</h3><div class="zeilen">${hier.slice(0, 4).map(t => eintrag(t, stelleVon(t, R.kinder(id, S.motive)), ['m:' + id]))}</div><a class="textlink" href="${regalLink(['m:' + id])}">Alle im Regal ansehen</a>`;
}

/* ---------- Suche ---------- */
const leereSuche = () => ({ q: '', z: 'alles', person: '', ort: '', technik: '', luzid: '', n: 30 });
let sf = leereSuche();
function suche() {
  const opt = (typ, name) => h`<label class="klein">${name}<select class="feld" data-filter="${typ}" style="margin-top:6px"><option value="">Alle</option>${(typ === 'technik' ? TECHNIKEN.map(x => [x, x]) : typ === 'luzid' ? [...Object.entries(LUZID), ['unklar', 'Ohne Angabe']] : typ === 'z' ? [] : motivListe(typ).map(m => [m.id, m.name])).map(([k, v]) => h`<option value="${k}" ${sf[typ] === k ? roh('selected') : ''}>${v}</option>`)}</select></label>`;
  const aktiv = ['person', 'ort', 'technik', 'luzid'].filter(k => sf[k]).length + (sf.z !== 'alles');
  return h`<h1 tabindex="-1">Suche</h1><input class="feld mt" id="suchfeld" type="search" value="${sf.q}" placeholder="Wort oder „ganze Wendung“" aria-label="Träume durchsuchen" autocomplete="off" autocapitalize="off" enterkeyhint="search" style="min-height:52px">
    <details class="mehr" style="margin-top:12px" ${aktiv ? roh('open') : ''}><summary>Filter${i('runter')}</summary><div class="stapel" style="padding-bottom:18px">${auswahl('z', ZEITRAUM, sf.z)}<div class="zwei">${opt('person', 'Person')}${opt('ort', 'Ort')}${opt('technik', 'Technik in der Nacht')}${opt('luzid', 'Luzidität')}</div></div></details><div id="treffer" class="mt" aria-live="polite"></div>`;
}
function sucheTreffer() {
  const ziel = $('#treffer'); if (!ziel || !S) return;
  const aktiv = sf.person || sf.ort || sf.technik || sf.luzid || sf.z !== 'alles';
  if (!sf.q.trim() && !aktiv) { ziel.innerHTML = teil(h`<p class="klein">Gesucht wird in ${traeumeText(alle().length)}, nur auf diesem Gerät.</p>`); return; }
  const basis = imZeitraum(sf.z).filter(t => (!sf.person || merk(t).has('m:' + sf.person)) && (!sf.ort || merk(t).has('m:' + sf.ort)) && (!sf.luzid || t.luzid === sf.luzid) && (!sf.technik || S.naechte.get(t.nacht)?.versuche.some(v => v.technik === sf.technik)));
  const such = weit => { const f = R.suchfunktion(sf.q, weit); return basis.map(t => ({ t, s: f(tokens(t)) || (t.titel && f(R.zerlege(t.titel)) ? [] : null) })).filter(x => x.s); };
  let l = such(sf.weit); const mehr = sf.q.trim() && !sf.weit ? such(true).length - l.length : 0;
  const w = R.wort(sf.q.trim()), m = w.length > 1 && motivListe().filter(x => [x.name, ...x.varianten].some(v => R.wort(v).startsWith(w))).slice(0, 4);
  ziel.innerHTML = teil(h`${m?.length ? h`<div class="reihe" style="margin-bottom:18px">${m.map(x => h`<a class="chip" href="${regalLink(['m:' + x.id])}">Brett ${x.name}<span class="n">${mitKindern(x.id).length}</span></a>`)}</div>` : ''}
    <p class="klein">${traeumeText(l.length)} gefunden</p>${mehr > 0 ? h`<button class="textlink" data-tu="weit">Auch Wörter, die so anfangen (${mehr})</button>` : ''}
    <div data-kontext="${kontext(l.map(x => x.t), 'suche')}">${l.slice(0, sf.n).map(x => eintrag(x.t, x.s[0] ? ausschnitt(x.t.text, x.s[0].von, x.s[0].bis) : ''))}</div>${l.length > sf.n ? h`<button class="knopf leise" data-tu="mehrtreffer">Weitere anzeigen (${l.length - sf.n})</button>` : ''}`);
}

/* ---------- Abgleich zwischen Geräten ---------- */
let ab = null, abTimer; // { z, laeuft, nochmal, wartet, fehler, um }
const AB_FEHLER = {
  offline: 'Gerade keine Verbindung. Der Abgleich läuft von selbst weiter.', pause: 'GitHub bittet um eine Pause. Es geht später von selbst weiter.', dienst: 'GitHub antwortet nicht richtig. Der nächste Versuch läuft von selbst.',
  schluessel: 'GitHub nimmt den Zugangsschlüssel nicht an. Vielleicht ist er abgelaufen oder unvollständig.', rechte: 'Der Zugangsschlüssel darf nicht schreiben. Er braucht für Contents das Recht Read and write.', ort: 'Diesen Speicher gibt es nicht, oder der Schlüssel ist nicht dafür freigegeben.',
  oeffentlich: 'Dieser Speicher ist öffentlich. Stelle ihn bei GitHub auf privat.', fremd: 'In diesem Speicher liegt ein anderer Palast. Willst du ihn hier nutzen, sichere diesen, lösche ihn auf diesem Gerät und wähle dann auf der Startseite „Mit anderem Gerät verbinden“.',
  kaputt: 'Der Stand bei GitHub ist unvollständig oder beschädigt. Auf diesem Gerät wurde nichts verändert.', version: 'Ein anderes Gerät nutzt eine neuere Version. Öffne die App noch einmal neu.', leer: 'In diesem Speicher liegt noch kein Palast. Richte den Abgleich zuerst auf dem Gerät mit deinen Träumen ein.',
};
const AB_STILL = ['offline', 'pause', 'dienst'];
const abOrt = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] + '/gedankenpalast-daten' : '';
const abStatus = () => ab?.fehler ? AB_FEHLER[ab.fehler] || 'Der Abgleich hat nicht geklappt. Der nächste Versuch läuft von selbst.' : ab?.laeuft ? 'Gleicht ab …' : ab?.wartet ? 'Neues ist da und wird übernommen, sobald du hier fertig bist.' : ab?.um ? 'Zuletzt abgeglichen um ' + uhr(ab.um) + '.' : 'Startet gleich.';
function abZeige() { const e = $('#ab-status'); if (e) { e.textContent = abStatus(); e.classList.toggle('fehlertext', !!ab?.fehler && !AB_STILL.includes(ab.fehler)); } }
function plane(ms = ed ? 8000 : 2000) { if (!ab) return; clearTimeout(abTimer); abTimer = setTimeout(gleicheAb, ms); }
async function gleicheAb() {
  const s = S, a = ab; clearTimeout(abTimer);
  if (!a || !s) return;
  if (a.laeuft) { a.nochmal = true; return; }
  a.laeuft = true; a.nochmal = false; abZeige();
  const reihe = tu => { const lauf = kette.then(() => { if (S !== s || ab !== a) throw new Hinweis('zu'); return tu(); }); kette = lauf.catch(() => {}); return lauf; };
  let neues = false, fehler = null;
  try {
    await G.gleicheAb(a.z, s.key, {
      kopf: () => s.kopf,
      merke: (z, faecher) => reihe(() => D.abgleichSchreiben(s.key, z, faecher, G.fachVon)),
      uebernimm: (z, faecher, basis) => reihe(async () => {
        const hier = new Map([...s.motive, ...s.traeume, ...s.naechte, ...s.schloss]), stand = G.fuehreZusammen(basis, hier, z.basis);
        const objekte = [...stand.values()].filter(o => !G.gleich(o, hier.get(o.id))), weg = [...hier.keys()].filter(id => !stand.has(id));
        if (objekte.length || weg.length) {
          // Was gerade offen ist, wird nicht unter den Händen verändert.
          const offen = ed && (stand.get(ed.t.id) !== hier.get(ed.t.id) && !G.gleich(stand.get(ed.t.id), hier.get(ed.t.id)));
          if (offen || blatt.open || /^#\/(motiv|import)/.test(location.hash)) throw new Hinweis('spaeter');
        }
        if (objekte.length || weg.length || faecher.length || z.head !== a.z.head) await D.abgleichSchreiben(s.key, z, faecher, G.fachVon, objekte, weg);
        if (S !== s) throw new Hinweis('zu');
        if (objekte.length || weg.length) { neues = true; for (const id of weg) for (const f of [s.motive, s.traeume, s.naechte, s.schloss]) f.delete(id); objekte.forEach(einordnen); frisch(); }
        return stand;
      }),
    });
    a.um = Date.now(); a.wartet = false;
  } catch (x) { if (x.message === 'spaeter') a.wartet = true; else if (x.message !== 'zu') { fehler = x.art || 'unbekannt'; if (!x.art) console.error(x.name, x.message); } }
  a.laeuft = false; if (ab !== a || S !== s) return;
  const andersAlsVorher = a.fehler !== fehler; a.fehler = fehler;
  const tippt = document.activeElement?.matches?.('input, textarea, select') || lese?.beschaeftigt;
  if ((neues || (andersAlsVorher && !location.hash.slice(2))) && !ed && !blatt.open && !tippt) { const an = leisteAn, y = lese?.rolle; zeige(scrollY); if (lese) { lese.rolle = y || 0; zeigeLeiste(an); } } else abZeige();
  if (a.nochmal) plane(500);
}
async function abLaden(key, kaputt) {
  let z; try { z = await D.abgleichLesen(key); } catch { return; }
  if (!z) return;
  // Beschädigte Einträge gelten nicht als gelöscht, sie werden neu geholt.
  for (const id of kaputt) { z.basis.delete(id); delete z.shas[G.fachVon(id)]; z.head = ''; }
  ab = { z };
}
function leseVerbindung() {
  const ort = $('#ab-ort').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''), token = $('#ab-token').value.trim();
  if (!/^[\w-]+\/[\w.-]+$/.test(ort)) throw new Hinweis('Der Speicher heißt immer name/speicher, zum Beispiel ' + (abOrt || 'name/gedankenpalast-daten') + '.');
  if (!/^github_pat_\w{20,}$/.test(token)) throw new Hinweis('Der Schlüssel beginnt mit github_pat_. Kopiere ihn vollständig.');
  return G.neuerZustand(ort, token);
}
const abFelder = () => h`<div><label class="klein" for="ab-ort">Speicher</label><input class="feld" id="ab-ort" value="${ab?.z.repo || abOrt}" autocomplete="off" autocapitalize="off" spellcheck="false" required></div><div><label class="klein" for="ab-token">Zugangsschlüssel</label><input class="feld" id="ab-token" placeholder="github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false" required></div>`;
const abArt = x => { throw x instanceof G.AbgleichFehler ? new Hinweis(x.art === 'offline' ? 'Keine Verbindung zu GitHub. Bitte noch einmal versuchen.' : AB_FEHLER[x.art]) : x; };
function abgleichSeite() {
  if (S.demo) return mehr();
  const formular = h`<form id="abform" class="stapel mt">${abFelder()}<p class="fehlertext" id="fehler" role="alert"></p><button class="knopf">${ab ? 'Schlüssel ersetzen' : 'Verbinden'}</button></form>`;
  const schluesselLink = h`<a class="textlink" href="https://github.com/settings/personal-access-tokens/new?name=Gedankenpalast&amp;expires_in=365&amp;contents=write" target="_blank" rel="noopener noreferrer">Schlüssel bei GitHub erzeugen</a>`;
  if (ab) return h`${kopf('#/mehr')}<h1 tabindex="-1">Abgleich</h1><p class="klein ${ab.fehler && !AB_STILL.includes(ab.fehler) ? 'fehlertext' : ''}" id="ab-status" role="status" style="margin-top:6px">${abStatus()}</p><p class="klein mt">Speicher: ${ab.z.repo}</p>
    <div class="reihe mt"><button class="knopf" data-tu="abjetzt">Jetzt abgleichen</button></div>
    <h2>Weiteres Gerät</h2><p class="klein">Öffne dort den Gedankenpalast und wähle auf der Startseite „Mit anderem Gerät verbinden“. Du brauchst dein Passwort, den Namen des Speichers und den Zugangsschlüssel.</p>
    <h2>Zugangsschlüssel</h2><p class="klein">Er gilt höchstens ein Jahr. Danach erzeugst du einen neuen und trägst ihn hier ein.</p>${schluesselLink}${formular}
    <h2>Beenden</h2><p class="klein">Deine Träume bleiben auf diesem Gerät. Den verschlüsselten Stand im Internet löschst du bei GitHub.</p><button class="knopf leise mt" data-tu="abende">Abgleich beenden</button>`;
  return h`${kopf('#/mehr')}<h1 tabindex="-1">Abgleich</h1><p class="mt">iPhone und Laptop zeigen dann denselben Palast. Deine Träume werden auf dem Gerät verschlüsselt, bevor sie es verlassen. GitHub sieht nur unlesbare Pakete und wann du etwas änderst.</p>
    <p class="klein mt">Beginne auf dem Gerät, auf dem deine Träume vollständig sind.</p>
    <h2>1. Privaten Speicher anlegen</h2><p class="klein">Name gedankenpalast-daten, Sichtbarkeit Private.</p><a class="textlink" href="https://github.com/new?name=gedankenpalast-daten&amp;visibility=private" target="_blank" rel="noopener noreferrer">Speicher bei GitHub anlegen</a>
    <h2>2. Zugangsschlüssel erzeugen</h2><p class="klein">Wähle bei „Repository access“ nur gedankenpalast-daten aus. Bei „Permissions“ muss Contents auf „Read and write“ stehen. GitHub zeigt den Schlüssel nur einmal, du brauchst ihn auch für das zweite Gerät.</p>${schluesselLink}
    <h2>3. Verbinden</h2>${formular}`;
}

/* ---------- Einstellungen und Sicherung ---------- */
const SPERRE = { 0: 'Sofort', 1: '1 Min', 5: '5 Min', 15: '15 Min' };
const sicherungFaellig = () => !S.demo && !S.raum && S.traeume.size > 2 && +merke.lies('geaendert', 0) > +merke.lies('sicherung', 0) && Date.now() - merke.lies('sicherung', 0) > 7 * 864e5;
function mehr() {
  const s = +merke.lies('sicherung', 0);
  navigator.storage?.persisted?.().then(p => { const e = $('#dauerhaft'); if (e) e.textContent = p ? 'Der Browser hat dauerhaften Speicher zugesagt.' : 'Der Browser hat keinen dauerhaften Speicher zugesagt. Lege die App auf den Homebildschirm und sichere regelmäßig.'; });
  return h`${kopf()}<h1 tabindex="-1">Einstellungen</h1>
    ${S.raum && !S.demo ? h`<h2>Verborgener Raum</h2><p class="klein">${raumSchloss() ? 'Dieser Raum hat ein eigenes Passwort.' : 'Dieser Raum öffnet sich mit deinem Palastpasswort.'}</p><div class="reihe mt"><button class="knopf leise" data-tu="raumpw">${raumSchloss() ? 'Passwort ändern' : 'Eigenes Passwort vergeben'}</button>${raumSchloss() ? h`<button class="knopf leise" data-tu="raumpwweg">Palastpasswort verwenden</button>` : ''}</div>` : ''}
    <h2>Sicherung</h2><p class="klein">Die Datei ist verschlüsselt. Öffnen lässt sie sich nur mit deinem Passwort oder dem Wiederherstellungscode. ${s ? 'Zuletzt gesichert am ' + new Date(s).toLocaleDateString('de-DE') + '.' : 'Bisher gibt es keine Sicherung.'}</p><p class="klein" id="dauerhaft" style="margin-top:8px"></p>
    <div class="reihe mt"><button class="knopf" data-tu="sichern" ${S.demo ? roh('disabled') : ''}>Sicherung speichern</button><button class="knopf leise" data-tu="einspielen" ${S.demo ? roh('disabled') : ''}>Sicherung einspielen</button></div>
    ${S.demo ? '' : h`<h2>Geräte</h2><a class="zeile zeilen" href="#/abgleich"><span>Abgleich mit anderen Geräten<small id="ab-status">${ab ? abStatus() : 'Aus. Verbinde zum Beispiel iPhone und Laptop.'}</small></span>${i('weiter')}</a>`}
    <h2>Übernehmen</h2><a class="zeile zeilen" href="#/import"><span>Träume aus einer anderen App<small>CSV, JSON oder Text mit Datum</small></span>${i('weiter')}</a>
    <h2>Sperre</h2><p class="klein" style="margin-bottom:12px">So lange bleibt der Palast offen, wenn du die App verlässt.</p>${auswahl('sperre', SPERRE, merke.lies('sperre', '5'))}
    ${S.demo ? '' : h`<div class="zeilen mt"><button class="zeile" data-tu="passwort"><span>Passwort ändern</span>${i('weiter')}</button><button class="zeile" data-tu="neuercode"><span>Neuen Wiederherstellungscode erzeugen<small>Der alte gilt dann nur noch für alte Sicherungen</small></span>${i('weiter')}</button></div>
    <h2>Alles löschen</h2><p class="klein">${ab ? 'Entfernt alle Träume und die Verbindung nur von diesem Gerät. Auf anderen Geräten und im Abgleich bleiben sie.' : 'Entfernt alle Träume von diesem Gerät. Ohne Sicherung gibt es keinen Weg zurück.'}</p><button class="knopf fehler mt" data-tu="alleswegfrage">Alles löschen</button>`}`;
}
async function speichereDatei() {
  await kette;
  const text = await D.sicherung(), datei = new File([text], `gedankenpalast-${R.tag(new Date())}.json`, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); } catch (e) { if (e.name === 'AbortError') return; throw e; }
  } else { const a = document.createElement('a'); a.href = URL.createObjectURL(datei); a.download = datei.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
  merke.setze('sicherung', Date.now()); melde('Sicherung erstellt'); zeige(scrollY);
}
function waehleDatei() { return new Promise(ok => { const e = document.createElement('input'); e.type = 'file'; e.accept = '.json,application/json'; e.onchange = async () => ok(e.files[0] ? await e.files[0].text() : null); e.click(); }); }

/* ---------- Übernehmen aus anderen Apps ---------- */
let im = null; // { text, mdy, r, neu, doppelt }
function importSeite() {
  im = null;
  return h`${kopf('#/mehr')}<h1 tabindex="-1">Träume übernehmen</h1><p class="klein" style="margin-top:8px">Exportiere deine Träume in der anderen App als CSV, JSON oder Text. Du siehst zuerst eine Vorschau. Die Datei wird nur auf diesem Gerät gelesen.</p>
    <div class="stapel mt"><label class="klein">Datei<input class="feld" type="file" id="im-datei" accept=".csv,.json,.txt,.md,.tsv,text/*,application/json" style="margin-top:6px"></label>
    <label class="klein">Oder Text einfügen<textarea class="feld" id="im-text" placeholder="25.12.2025&#10;Ich war wieder in der alten Wohnung …" style="margin-top:6px;min-height:150px;max-height:40svh"></textarea></label><button class="knopf leise" data-tu="imlesen">Vorschau anzeigen</button></div><div id="im-vorschau" class="mt" aria-live="polite"></div>`;
}
function importVorschau(text, mdy = null) {
  const ziel = $('#im-vorschau');
  try { im = { text, r: I.lies(text, mdy) }; } catch (x) { im = null; ziel.innerHTML = teil(h`<p class="fehlertext">${x.message}</p>`); return; }
  const { r } = im, da = new Map([...S.traeume.values()].map(t => [I.fingerabdruck(datum(t), t.text), t])), geteilt = new Set([...S.traeume.values()].map(t => t.aus).filter(Boolean)), name = n => [...S.motive.values()].find(m => R.wort(m.name) === R.wort(n))?.id; im.neu = []; im.doppelt = 0; im.mehr = []; im.umbau = []; im.fremd = 0;
  for (const t of r.traeume) { const f = I.fingerabdruck(t.datum, t.text);
    if (geteilt.has(I.kurz(f))) { im.doppelt++; continue; }
    if (t.teile) { const alt = da.get(f); if (alt?.text.trim() === t.text.trim() && !(t.teile.length === 1 && alt.privat)) im.umbau.push([alt.id, t]); else if (alt?.privat) im.doppelt++; else im.fremd++; continue; }
    if (t.links) t.gefuehle = t.gefuehle.filter(g => GEFUEHLE.includes(g)); if (t.datum && da.has(f)) { const alt = da.get(f); if (r.motive && alt && I.ergaenze(alt, t, name)) im.mehr.push([alt.id, t]); else im.doppelt++; } else { da.set(f, null); im.neu.push(t); } }
  const n = im.neu, d = n.filter(t => t.datum).map(t => t.datum).sort(), ohne = n.length - d.length;
  const trennt = im.umbau.filter(([, t]) => t.teile.length > 1).length, ganz = im.umbau.length - trennt;
  const hinweise = [trennt && `${zahl(trennt, 'Eintrag wird', 'Einträge werden')} aufgeteilt: Ein Teil bleibt im Regal, der andere kommt in den verborgenen Raum. Kein Wort geht verloren.`, ganz && `${zahl(ganz, 'Eintrag zieht', 'Einträge ziehen')} ganz in den verborgenen Raum.`, im.fremd && `${zahl(im.fremd, 'Eintrag wurde', 'Einträge wurden')} hier nicht so gefunden oder inzwischen geändert und ${im.fremd === 1 ? 'bleibt' : 'bleiben'}, wie ${im.fremd === 1 ? 'er ist' : 'sie sind'}.`, !im.umbau.length && r.motive?.length && `Mit ${zahl(r.motive.length, 'Motiv', 'Motiven')} schon verknüpft.`, im.mehr.length && `${zahl(im.mehr.length, 'vorhandener Traum bekommt', 'vorhandene Träume bekommen')} fehlende Motive, Gefühle und Angaben dazu. Deine Texte und eigenen Angaben bleiben.`, im.doppelt && `${zahl(im.doppelt, 'Traum ist', 'Träume sind')} schon da und ${im.doppelt === 1 ? 'wird' : 'werden'} übersprungen.`, r.leer && `${zahl(r.leer, 'Eintrag', 'Einträge')} ohne Text ${r.leer === 1 ? 'fehlt' : 'fehlen'}.`, r.ignoriert.length && `Nicht übernommen: ${r.ignoriert.join(', ')}.`, r.vorspann && `Vor dem ersten Datum steht Text, der nicht übernommen wird: „${anfang(r.vorspann, 60)}“`].filter(Boolean);
  ziel.innerHTML = teil(h`<h2>${n.length ? zahl(n.length, 'Traum', 'Träume') + ' gefunden' : im.mehr.length ? zahl(im.mehr.length, 'Traum', 'Träume') + ' ergänzen' : im.umbau.length ? zahl(im.umbau.length, 'Traum', 'Träume') + ' ordnen' : 'Nichts Neues gefunden'}</h2>${d.length ? h`<p class="klein">${datumKurz(d[0])} bis ${datumKurz(d.at(-1))}</p>` : ''}${hinweise.map(x => h`<p class="klein" style="margin-top:6px">${x}</p>`)}
    ${r.unklar ? h`<p class="klein mt" style="margin-bottom:8px">Was bedeutet 03/04/2025 in deiner Datei?</p>${auswahl('mdy', { 0: '3. April', 1: '4. März' }, +r.mdy)}` : ''}
    ${ohne ? h`<label class="klein mt" style="display:block">${zahl(ohne, 'Traum hat', 'Träume haben')} kein Datum. Einsortieren unter<input class="feld" type="date" id="im-ersatz" value="${R.nachtDatum()}" style="margin-top:6px"></label>` : ''}
    ${n.length ? h`<h3>So sehen ${n.length > 3 ? 'die ersten drei' : 'sie'} aus</h3><div class="zeilen">${n.slice(0, 3).map(t => h`<div class="eintrag"><span class="klein">${t.datum ? datumKurz(t.datum) : 'Ohne Datum'}${t.luzid === 'luzid' ? ' · Luzid' : ''}</span>${t.titel ? h`<strong>${t.titel}</strong>` : ''}<p>${anfang(t.text, 220)}</p></div>`)}</div>` : ''}${n.length || im.mehr.length || im.umbau.length ? h`<button class="knopf mt" data-tu="imfertig">${!n.length && im.umbau.length ? 'Jetzt ordnen' : n.length ? zahl(n.length, 'Traum', 'Träume') + ' übernehmen' : zahl(im.mehr.length, 'Traum', 'Träume') + ' ergänzen'}</button>` : ''}`);
  ziel.scrollIntoView({ block: 'start' });
}

/* ---------- Dialoge ---------- */
function oeffneBlatt(inhalt) { blatt.innerHTML = teil(inhalt); if (!blatt.open) blatt.showModal(); }
const frageNach = (titelText, text, knopf, tu, daten = {}) => oeffneBlatt(h`<h2 id="blatt-titel">${titelText}</h2><p class="klein">${text}</p><div class="zwei mt"><button class="knopf leise" data-tu="blattzu">Abbrechen</button><button class="knopf fehler" data-tu="${tu}" ${roh(Object.entries(daten).map(([k, v]) => `data-${k}="${sicher(v)}"`).join(' '))}>${knopf}</button></div>`);
const gpt = { namen: false, notiz: false };
function gptText(t) {
  let text = t.text, ersetzt = 0; const pers = R.bestaetigt(t).map(x => S.motive.get(x)).filter(m => m?.typ === 'person');
  if (gpt.namen) { const f = R.finde(tokens(t), R.baueIndex(pers)); for (const x of f.reverse()) { text = text.slice(0, x.von) + 'Person ' + String.fromCharCode(65 + pers.findIndex(m => m.id === x.id)) + text.slice(x.bis); ersetzt++; } }
  if (gpt.notiz && t.notiz) text += '\n\nNotiz: ' + t.notiz;
  return { text, ersetzt, pers };
}
function gptBlatt(t) {
  const r = gptText(t);
  const sch = (k, name) => h`<div class="schalterzeile"><span>${name}</span><button class="schalter" role="switch" aria-checked="${gpt[k]}" aria-label="${name}" data-tu="gptschalter" data-k="${k}" data-t="${t.id}"></button></div>`;
  oeffneBlatt(h`<h2 id="blatt-titel">Das wird kopiert</h2><div class="vorschau">${r.text}</div><p class="klein" style="margin-top:10px">Enthalten: Traumtext${gpt.notiz && t.notiz ? ' und Notiz' : ''}${r.ersetzt ? `, ${zahl(r.ersetzt, 'Name', 'Namen')} ersetzt` : ''}. Nicht enthalten: Datum, Motive, Deutung.</p>${r.pers.length ? sch('namen', 'Bestätigte Namen ersetzen') : ''}${t.notiz ? sch('notiz', 'Notiz anhängen') : ''}<div class="zwei mt"><button class="knopf leise" data-tu="blattzu">Abbrechen</button><button class="knopf" data-tu="gptkopie" data-t="${t.id}">Kopieren</button></div>`);
}

/* ---------- Aktionen ---------- */
const A = {
  zurueck: e => zurueck(e.dataset.weg), weg: e => geh(e.dataset.ziel, true), blattzu: () => blatt.close(), sperren: () => sperre(),
  mehrzeigen: e => { const y = scrollY; geh(e.dataset.ziel, true); scrollTo(0, y); },
  neu: e => { geh('#/neu' + (e.dataset.nacht ? '?nacht=' + e.dataset.nacht : '')); $('#text')?.focus(); },
  schalte: e => e.setAttribute('aria-checked', e.getAttribute('aria-checked') !== 'true'),
  waehle: e => {
    const g = e.parentNode, name = g.dataset.name, ab = ed && name === 'klarheit' && e.getAttribute('aria-pressed') === 'true';
    g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e && !ab));
    const v = ab ? null : e.dataset.wert;
    if (name === 'mdy') return importVorschau(im.text, v === '1');
    if (name === 'sperre') merke.setze('sperre', v);
    if (name === 'z') { sf.z = v; sf.n = 30; sucheTreffer(); }
    if (ed && name === 'luzid') { // Steuern geht nur im luziden Traum. Beim Umschalten bleibt der Wert gemerkt, falls man sich vertippt hat.
      if (ed.t.kontrolle) ed.steuer = ed.t.kontrolle;
      ed.t = { ...ed.t, luzid: v, kontrolle: v === 'luzid' ? ed.steuer ?? null : null }; $('#steuern').innerHTML = teil(steuerung(ed.t.kontrolle)); $('#steuern').hidden = v !== 'luzid'; return geschrieben();
    }
    if (ed && name === 'klarheit') { ed.t = { ...ed.t, klarheit: +v || null }; $('#klarheit-text').textContent = KLARHEIT[+v || 0] || '1 nur ein Gefühl, 5 wie echt'; geschrieben(); }
  },
  gefuehl: e => { const g = e.dataset.wert, da = ed.t.gefuehle.includes(g); ed.t = { ...ed.t, gefuehle: da ? ed.t.gefuehle.filter(x => x !== g) : [...ed.t.gefuehle, g] }; e.setAttribute('aria-pressed', !da); geschrieben(); },
  speichern: async () => { const e = ed; await schliesseEntwurf(); if (!S) return; geh('#/', true); if (S.traeume.has(e.t.id) && !traum(e.t.id)) umgezogen(e.t); },
  // Zurück dorthin, wo das Bearbeiten begann. Von der Startseite und nach einem neuen Traum geht es zu den Details, dort warten die Fundstellen.
  fertig: async () => { const e = ed; await schliesseEntwurf(); if (!S) return; if (!traum(e.t.id)) { geh('#/', true); if (S.traeume.has(e.t.id)) umgezogen(e.t); return; } if (vonListe()) return history.back(); geh('#/details/' + e.t.id, true); },
  lesen: e => { if (history.state?.von === '#/traum/' + e.dataset.t) return history.back(); auswahlIds = null; geh('#/traum/' + e.dataset.t); },
  ausbuch: e => { if (!lese.beschaeftigt) geh(`#/${e.dataset.ziel}/${lese.id}`); },
  blaettern: e => lese.dreh(+e.dataset.r),
  papier: e => { const n = $('#buch').classList.toggle('nacht'); merke.setze('papier', n ? 'nacht' : 'tag'); e.textContent = n ? 'Tag' : 'Nacht'; },
  leseschrift: () => { const b = $('#buch'), g = ((+merke.lies('leseschrift', 0) || 0) + 1) % 3; b.classList.remove('g0', 'g1', 'g2'); b.classList.add('g' + g); merke.setze('leseschrift', g); },
  ton: e => { const an = merke.lies('ton') !== '1'; merke.setze('ton', an ? '1' : '0'); e.textContent = an ? 'Ton an' : 'Ton aus'; e.setAttribute('aria-pressed', an); },
  privat: e => { const an = !ed.t.privat; ed.t = { ...ed.t, privat: an || undefined }; e.setAttribute('aria-checked', an); geschrieben(); },
  umzug: async e => { const t = traum(e.dataset.t), n = { ...t, privat: !t.privat || undefined }; await sichere([n]); geh('#/regal', true); umgezogen(n); },
  raumzu: () => raumWechsel(false),
  raumpw: () => oeffneBlatt(h`<h2 id="blatt-titel">Passwort für diesen Raum</h2><form id="raumpwform" class="stapel">${geheimFeld('raumpw1', 'Neues Passwort, mindestens 4 Zeichen')}${geheimFeld('raumpw2', 'Neues Passwort wiederholen')}<p class="klein">Das Palastpasswort öffnet diesen Raum dann nicht mehr. Vergisst du das neue, hilft nur dein Wiederherstellungscode.${ab ? ' Es gilt auch auf deinen anderen Geräten.' : ''}</p><p class="fehlertext" id="fehler" role="alert"></p><button class="knopf">Speichern</button></form>`),
  raumpwweg: async () => { await sichere([{ id: 'raum', art: 'raum', schloss: null }]); zeige(scrollY); melde('Es gilt wieder das Palastpasswort'); },
  weiterer: async () => { const d = ed.datum; await schliesseEntwurf(); geh('#/neu?nacht=' + d, true); $('#text')?.focus(); },
  traumweg: e => frageNach('Diesen Traum löschen?', 'Text und Verknüpfungen verschwinden von diesem Gerät. Das lässt sich nicht rückgängig machen.', 'Löschen', 'traumwegja', { t: e.dataset.t }),
  traumwegja: async e => { clearTimeout(ed?.timer); ed = null; await sichere([], [e.dataset.t]); vonListe() && !history.state.von.includes(e.dataset.t) ? history.back() : geh('#/regal', true); melde('Traum gelöscht'); },
  loesen: async e => { const t = traum(e.dataset.t), id = e.dataset.m, da = funde(t).some(f => f.id === id); await sichere([bleibtDrin({ ...t, links: [...t.links.filter(l => l.motiv !== id), ...(da ? [{ motiv: id, status: 'verworfen', stelle: '' }] : [])] })]); zeige(scrollY); },
  pruefe: async e => { const t = traum(e.dataset.t), f = R.vorschlaege(t, funde(t), S.motive).find(x => x.id === e.dataset.m); if (!f) return; const y = scrollY; await sichere([mitLink(t, f, e.dataset.ja ? 'bestaetigt' : 'verworfen')]); zeige(y); },
  alleklar: async e => { const neu = new Map(); let n = 0; for (const { t, f } of offene()) if (!f.unsicher && (!e.dataset.m || f.id === e.dataset.m)) { neu.set(t.id, mitLink(neu.get(t.id) || t, f, 'bestaetigt')); n++; } await sichere([...neu.values()]); zeige(0); melde(zahl(n, 'Stelle', 'Stellen') + ' bestätigt'); },
  motivneu: e => motivDialog(e.dataset.t, e.dataset.wort),
  rueckwirkend: async e => { await sichere([{ ...S.motive.get(e.dataset.m), rueckwirkend: true }]); geh('#/pruefen?m=' + e.dataset.m); },
  schiebe: async e => { const m = S.motive.get(e.dataset.m), l = nachbarn(m), b = l[l.indexOf(m) + +e.dataset.um]; if (!b) return; await sichere([{ ...m, pos: b.pos }, { ...b, pos: m.pos }]); zeige(scrollY); },
  fuehre: e => { const ziel = S.motive.get($('#m-ziel').value), m = S.motive.get(e.dataset.m); if (!ziel) return melde('Wähle zuerst einen Raum.'); frageNach(`${m.name} in ${ziel.name} aufgehen lassen?`, `Alle Träume und Schreibweisen wandern zu ${ziel.name}. Der Raum ${m.name} verschwindet.`, 'Zusammenführen', 'fuehreja', { m: m.id, z: ziel.id }); },
  fuehreja: async e => { const r = R.fuehreZusammen(e.dataset.m, e.dataset.z, [...S.traeume.values()], S.motive), privat = [e.dataset.m, e.dataset.z].some(x => S.motive.get(x).privat); await sichere([...r.motive.map(m => m.id === e.dataset.z && privat ? { ...m, privat } : m), ...r.traeume], [e.dataset.m]); geh(regalLink(['m:' + e.dataset.z]), true); melde('Zusammengeführt'); },
  motivweg: e => frageNach(`${S.motive.get(e.dataset.m).name} löschen?`, 'Das Brett und alle Zuordnungen verschwinden. Die Träume selbst bleiben unverändert.', 'Löschen', 'motivwegja', { m: e.dataset.m }),
  motivwegja: async e => { const id = e.dataset.m, zu = new Set(S.motive.get(id).privat ? mitKindern(id).map(t => t.id) : []); await sichere([...[...S.motive.values()].filter(m => m.ober === id).map(m => ({ ...m, ober: null })), ...[...S.traeume.values()].filter(t => zu.has(t.id) || t.links.some(l => l.motiv === id)).map(t => ({ ...t, ...(zu.has(t.id) && { privat: true }), links: t.links.filter(l => l.motiv !== id) }))], [id]); geh('#/regal', true); },
  versuch: async e => { const d = e.dataset.d, n = [...S.naechte.values()].find(x => x.datum === d) || neueNacht(d), zeit = $('#versuch-zeit').value; if (!zeit) return melde('Bitte eine Uhrzeit wählen.'); await sichere([{ ...n, versuche: [...n.versuche, { technik: gewaehlt(app, 'technik'), zeit }] }]); zeige(scrollY); },
  versuchweg: async e => { const n = [...S.naechte.values()].find(x => x.datum === e.dataset.d); await sichere([{ ...n, versuche: n.versuche.filter((_, k) => k !== +e.dataset.k) }]); zeige(scrollY); },
  ohne: async e => { const n = [...S.naechte.values()].find(x => x.datum === e.dataset.d) || neueNacht(e.dataset.d); await sichere([{ ...n, ohne: !n.ohne }]); zeige(scrollY); },
  weit: () => { sf.weit = true; sucheTreffer(); }, mehrtreffer: () => { sf.n += 50; sucheTreffer(); },
  gpt: e => { gpt.namen = gpt.notiz = false; gptBlatt(traum(e.dataset.t)); }, gptschalter: e => { gpt[e.dataset.k] = !gpt[e.dataset.k]; gptBlatt(traum(e.dataset.t)); },
  gptkopie: async e => { try { await navigator.clipboard.writeText(gptText(traum(e.dataset.t)).text); blatt.close(); melde('Kopiert'); } catch { melde('Kopieren ging nicht. Markiere den Text in der Vorschau.'); } },
  deutung: e => oeffneBlatt(h`<h2 id="blatt-titel">Deutung</h2><form id="deutungform" data-t="${e.dataset.t}" class="stapel"><p class="klein">Steht getrennt vom Traum und zählt bei den Motiven nicht mit.</p><textarea class="feld" id="deutungtext" aria-label="Deutung" style="min-height:180px">${traum(e.dataset.t).deutung}</textarea><div class="zwei"><button type="button" class="knopf leise" data-tu="blattzu">Abbrechen</button><button class="knopf">Speichern</button></div></form>`),
  imlesen: () => { const t = $('#im-text').value; if (!t.trim()) return melde('Wähle eine Datei oder füge Text ein.'); importVorschau(t); },
  imfertig: async e => {
    if (!im?.neu.length && !im?.mehr.length && !im?.umbau.length) return; e.disabled = true;
    const ersatz = $('#im-ersatz')?.value || R.nachtDatum(), tage = new Map([...S.naechte.values()].map(n => [n.datum, n])), naechte = new Map(), jetztIso = new Date().toISOString(), mo = I.legeMotiveAn(im.r.motive || [], [...S.motive.values()], K.neueId, new Date(Date.now() + 1).toISOString());
    const neue = im.neu.map(t => {
      const d = t.datum || ersatz; let n = tage.get(d);
      if (!n || n.ohne) { n = { ...(n || neueNacht(d)), ohne: false }; tage.set(d, n); naechte.set(d, n); }
      return { id: K.neueId(), art: 'traum', nacht: n.id, titel: t.titel, text: t.text, zeit: t.zeit || new Date(d + 'T06:00').toISOString(), geaendert: null, importiert: jetztIso, klarheit: null, luzid: t.luzid, kontrolle: t.kontrolle || null, gefuehle: (t.gefuehle || []).filter(g => GEFUEHLE.includes(g)), notiz: t.notiz, deutung: '',
        links: (t.links || []).map(l => ({ motiv: mo.id.get(l.motiv), status: 'bestaetigt', stelle: l.stelle, hand: !l.stelle })) };
    });
    const mehr = im.mehr.map(([id, t]) => S.traeume.has(id) && I.ergaenze(S.traeume.get(id), t, n => mo.id.get(n))).filter(Boolean);
    const umbau = im.umbau.map(([id, t]) => S.traeume.has(id) && I.baueUm(S.traeume.get(id), t, n => mo.id.get(n), datum(S.traeume.get(id)))).filter(Boolean);
    try { await sichere([...mo.neu, ...naechte.values(), ...neue, ...mehr, ...umbau.flat()]); } catch (x) { e.disabled = false; throw x; }
    im = null; geh(mo.id.size ? '#/regal' : '#/muster', true); melde([neue.length && zahl(neue.length, 'Traum', 'Träume') + ' übernommen', mehr.length && zahl(mehr.length, 'Traum', 'Träume') + ' ergänzt', umbau.length && zahl(umbau.length, 'Traum', 'Träume') + ' geordnet'].filter(Boolean).join(', '));
    if (umbau.length) raumHinweis();
  },
  sichern: () => speichereDatei(),
  einspielen: async () => { const text = await waehleDatei(); if (!text) return; let s; try { s = D.liesSicherung(text); } catch (x) { return melde(x.message); } datei = s; oeffneBlatt(h`<h2 id="blatt-titel">Sicherung einspielen</h2><form id="mischen" class="stapel"><p class="klein">Fehlende Einträge kommen dazu. Was hier schon steht, bleibt unverändert.</p><input class="feld" type="password" id="mischpw" aria-label="Passwort oder Wiederherstellungscode der Sicherung" placeholder="Passwort oder Code der Sicherung" required><p class="fehlertext" id="fehler" role="alert"></p><button class="knopf">Einspielen</button></form>`); },
  passwort: () => oeffneBlatt(h`<h2 id="blatt-titel">Passwort ändern</h2><form id="pwform" class="stapel"><input class="feld" type="password" id="pwalt" autocomplete="current-password" placeholder="Bisheriges Passwort" aria-label="Bisheriges Passwort" required><input class="feld" type="password" id="pw1" autocomplete="new-password" minlength="10" placeholder="Neues Passwort, mindestens 10 Zeichen" aria-label="Neues Passwort" required><input class="feld" type="password" id="pw2" autocomplete="new-password" placeholder="Neues Passwort wiederholen" aria-label="Neues Passwort wiederholen" required><p class="klein">Ältere Sicherungen öffnest du weiter mit dem alten Passwort.${ab ? ' Andere Geräte behalten ihr Passwort, bis du es auch dort änderst. Neu verbundene Geräte brauchen das neue.' : ''}</p><p class="fehlertext" id="fehler" role="alert"></p><button class="knopf">Ändern</button></form>`),
  neuercode: () => oeffneBlatt(h`<h2 id="blatt-titel">Neuer Code</h2><form id="codeform" class="stapel"><input class="feld" type="password" id="pwalt" autocomplete="current-password" placeholder="Passwort" aria-label="Passwort" required><p class="fehlertext" id="fehler" role="alert"></p><button class="knopf">Code erzeugen</button></form>`),
  alleswegfrage: () => frageNach('Wirklich alles löschen?', `Alle Träume und alle Räume verschwinden endgültig von diesem Gerät.`, 'Endgültig löschen', 'allesweg'),
  allesweg: async () => { ab = null; await kette; await D.leere(); merke.setze('sicherung', 0); location.hash = ''; location.reload(); },
  abjetzt: () => gleicheAb(),
  abende: async () => { ab = null; clearTimeout(abTimer); await kette; await D.abgleichWeg(); zeige(0); melde('Abgleich beendet'); },
  verbinde: () => startSeite('verbinden'),
  demo: () => { neuerBestand(demo(+new URLSearchParams(location.search).get('demo') || 160), null, null, true); geh('#/', true); },
  start: () => begruessung(), wiederher: () => startSeite('datei'), mitcode: () => startSeite('code'), mitpw: () => startSeite('sperre'),
  codefertig: async () => {
    if (await D.kopfLesen()) return location.reload();
    await D.kopfSchreiben(neu.kopf); const x = neu; neu = null; navigator.storage?.persist?.(); neuerBestand([], x.key, x.kopf); geh('#/', true);
  },
};
let datei = null, neu = null;

const F = {
  motivneu: nimmAuf,
  async raumpwform() {
    const p = $('#raumpw1').value; if (p.length < 4) throw new Hinweis('Nimm mindestens 4 Zeichen.'); if (p !== $('#raumpw2').value) throw new Hinweis('Die Passwörter sind verschieden.');
    const s = S, schloss = await K.neuesSchloss(p); if (S !== s) return; await sichere([{ id: 'raum', art: 'raum', schloss }]); blatt.close(); blatt.innerHTML = ''; zeige(scrollY); melde('Der Raum hat jetzt ein eigenes Passwort');
  },
  async raumform() { const s = S, p = $('#raumpw').value, eigen = raumSchloss(); if (!eigen) await versucheSchluessel(s.kopf, p); else if (!await K.schlossPasst(eigen, p)) await K.oeffne(s.kopf, p, 'code'); if (S === s) { blatt.close(); blatt.innerHTML = ''; raumWechsel(true); } },
  async motivform(f) {
    const m = S.motive.get(f.dataset.id), name = $('#m-name').value.trim(), varianten = [...new Set($('#m-var').value.split('\n').map(x => x.trim()).filter(x => R.zerlege(x).length))];
    if (!R.zerlege(name).length) return melde('Der Name braucht mindestens ein Wort.');
    const doppelt = [...S.motive.values()].find(x => x.id !== m.id && R.wort(x.name) === R.wort(name));
    if (doppelt) return melde(`${doppelt.name} gibt es schon. Du kannst beide zusammenführen.`);
    const privat = $('#m-privat').getAttribute('aria-checked') === 'true', neueRegel = name !== m.name || varianten.some(v => !m.varianten.includes(v));
    await sichere([{ ...m, name, varianten, typ: gewaehlt(f, 'typ'), zeichen: $('#m-zeichen').value.trim(), favorit: $('#m-favorit').getAttribute('aria-checked') === 'true', privat: privat || undefined, ober: $('#m-ober').value || null, bild: +(gewaehlt(f, 'bild') ?? m.bild), ...(neueRegel && { seit: new Date().toISOString(), rueckwirkend: false }) }]);
    if (!motiv(m.id) || (S.raum && m.privat && !privat)) { geh('#/regal', true); return umgezogen({ privat }); }
    geh(regalLink(['m:' + m.id]), true); if (neueRegel) bieteRueckwirkend(m.id); else melde('Gespeichert');
  },
  async abform() {
    const z = leseVerbindung(), s = S; await G.verbinde(z, s.key, s.kopf).catch(abArt); if (S !== s) return;
    const alt = ab?.z.repo === z.repo ? ab.z : null, n = alt ? { ...alt, token: z.token, zweig: z.zweig } : z;
    ab = null; clearTimeout(abTimer); await kette; if (!alt) await D.abgleichWeg(); await D.abgleichSchreiben(s.key, n, [], G.fachVon);
    ab = { z: n }; zeige(0); await gleicheAb(); if (ab && !ab.fehler) melde('Verbunden und abgeglichen');
  },
  async verbindenform() {
    if (await D.kopfLesen()) throw new Hinweis('Auf diesem Gerät gibt es schon einen Palast.');
    const z = leseVerbindung(), k = await G.liesKopf(z).catch(abArt); if (!k) throw new Hinweis(AB_FEHLER.leer);
    let key; try { key = await versucheSchluessel(k.kopf, $('#pw').value); } catch { throw new Hinweis('Das Passwort passt nicht zu diesem Palast.'); }
    await G.pruefeProbe(key, k).catch(abArt); await D.kopfSchreiben(k.kopf); await D.abgleichSchreiben(key, z, [], G.fachVon); navigator.storage?.persist?.();
    await betritt(key, k.kopf); melde('Deine Träume werden geholt …'); await gleicheAb(); if (ab && !ab.fehler) melde(traeumeText(alle().length) + ' geholt');
  },
  async deutungform(f) { await sichere([{ ...traum(f.dataset.t), deutung: $('#deutungtext').value.trim() }]); blatt.close(); zeige(scrollY); },
  async mischen() {
    const g = $('#mischpw').value, k = await versucheSchluessel(datei.kopf, g);
    const l = await Promise.all(datei.daten.map(s => K.entschluessle(k, s))), tage = new Map([...S.naechte.values()].map(n => [n.datum, n.id])), um = new Map(), dazu = [];
    for (const o of l) if (o.art === 'nacht' && !S.naechte.has(o.id)) { if (tage.has(o.datum)) um.set(o.id, tage.get(o.datum)); else dazu.push(o); }
    for (const o of l) if (o.art !== 'nacht' && !fach(o)?.has(o.id)) dazu.push(um.has(o.nacht) ? { ...o, nacht: um.get(o.nacht) } : o);
    await sichere(dazu); datei = null; blatt.close(); zeige(0); melde(zahl(dazu.filter(o => o.art === 'traum').length, 'Traum', 'Träume') + ' ergänzt');
  },
  async pwform() { if ($('#pw1').value !== $('#pw2').value) throw new Hinweis('Die neuen Passwörter sind verschieden.'); const { roh: r } = await K.oeffne(S.kopf, $('#pwalt').value); const k = await K.neuesPasswort(S.kopf, r, $('#pw1').value); await D.kopfSchreiben(k); S.kopf = k; await abKopf(); blatt.close(); melde('Passwort geändert'); },
  async codeform() { const { roh: r } = await K.oeffne(S.kopf, $('#pwalt').value), x = await K.neuerWiederherstellungscode(S.kopf, r); await D.kopfSchreiben(x.kopf); S.kopf = x.kopf; await abKopf(); oeffneBlatt(h`<h2 id="blatt-titel">Dein neuer Code</h2><p class="code">${x.code}</p><p class="klein" style="margin:12px 0">Bewahre ihn getrennt vom iPhone auf. Er wird nicht noch einmal gezeigt.</p><button class="knopf" data-tu="blattzu">Ich habe ihn notiert</button>`); },
  async anlegen() {
    if ($('#pw1').value !== $('#pw2').value) throw new Hinweis('Die Passwörter sind verschieden.');
    neu = await K.neuerTresor($('#pw1').value);
    app.innerHTML = teil(h`<div class="start"><img src="img/saal.webp" alt=""><h1 tabindex="-1">Dein zweiter Schlüssel</h1><p>Falls du das Passwort vergisst, öffnet nur dieser Code deine Träume. Schreib ihn auf Papier oder leg ihn in deinen Passwortmanager.</p><p class="code">${neu.code}</p><button class="knopf" data-tu="codefertig">Ich habe ihn notiert</button></div>`);
  },
  async oeffnen() { const k = await D.kopfLesen(), { key } = await K.oeffne(k, $('#pw').value); await betritt(key, k); },
  async mitcodeform() {
    if ($('#pw1').value !== $('#pw2').value) throw new Hinweis('Die Passwörter sind verschieden.');
    const k = await D.kopfLesen(), { key, roh: r } = await K.oeffne(k, $('#code').value, 'code'), n = await K.neuesPasswort(k, r, $('#pw1').value); await D.kopfSchreiben(n); await betritt(key, n);
  },
  async dateiform() {
    if (!datei) throw new Hinweis('Wähle zuerst die Sicherungsdatei.');
    if (await D.kopfLesen()) throw new Hinweis('Auf diesem Gerät gibt es schon einen Palast.');
    const k = await versucheSchluessel(datei.kopf, $('#pw').value);
    try { await Promise.all(datei.daten.map(s => K.entschluessle(k, s))); } catch { throw new Hinweis('Die Datei ist beschädigt. Es wurde nichts übernommen.'); }
    await D.spieleEin(datei); merke.setze('sicherung', Date.now()); navigator.storage?.persist?.(); const kf = datei.kopf; datei = null; await betritt(k, kf);
  },
};
class Hinweis extends Error {}
async function abKopf() { if (!ab) return; ab.z.kopfNeu = true; await D.abgleichSchreiben(S.key, ab.z, [], G.fachVon); plane(); }
async function versucheSchluessel(k, geheim) { try { return (await K.oeffne(k, geheim)).key; } catch { return (await K.oeffne(k, geheim, 'code')).key; } }

/* ---------- Start und Sperre ---------- */
async function betritt(key, k) {
  const { objekte, kaputt } = await D.ladeAlle(key);
  neuerBestand(objekte, key, k);
  // Falls die App mitten im Bearbeiten beendet wurde: Fundstellen am aktuellen Text abgleichen
  const krumm = [...S.traeume.values()].map(t => [t, pflege(t)]).filter(([t, l]) => l.length !== t.links.length).map(([t, links]) => ({ ...t, links }));
  if (krumm.length) await sichere(krumm);
  await abLaden(key, kaputt); plane(100);
  if (Date.now() - merke.lies('weg', 0) > KURZ_WEG) history.replaceState(null, '', '#/'); // nach längerer Pause beginnt die App vorn
  zeige(0); if (kaputt.length) melde(ab ? `${kaputt.length} beschädigte Einträge werden neu geholt.` : `${kaputt.length} Einträge sind beschädigt und fehlen. Spiele eine Sicherung ein.`);
}
const KURZ_WEG = 5 * 6e4;
let sperrt = false;
async function sperre() {
  if (!S || sperrt) return; sperrt = true;
  try {
    if (ed) await sichereEntwurf(ed, true);
    await kette;
    clearTimeout(ed?.timer); clearTimeout(abTimer); ab = null; lese?.zu(); lese = auswahlIds = null; kontexte.clear(); S = null; ed = null; datei = neu = im = null; sf = leereSuche(); rollstand.clear(); lassLos();
    if (blatt.open) blatt.close(); blatt.innerHTML = ''; app.innerHTML = ''; $('#meldung').textContent = '';
    await start();
  } catch { melde('Nicht gesperrt, weil der Text noch nicht gespeichert ist.'); } finally { sperrt = false; }
}
function startSeite(art) {
  document.body.className = 'zu';
  const zwei = h`<input class="feld" type="password" id="pw1" autocomplete="new-password" minlength="10" placeholder="Passwort, mindestens 10 Zeichen" aria-label="Passwort, mindestens 10 Zeichen" required><input class="feld" type="password" id="pw2" autocomplete="new-password" placeholder="Passwort wiederholen" aria-label="Passwort wiederholen" required>`;
  const fehler = h`<p class="fehlertext" id="fehler" role="alert"></p>`;
  const s = {
    neu: h`<h1 tabindex="-1">Gedankenpalast</h1><p>Deine Träume bleiben verschlüsselt auf diesem Gerät. Wähle ein langes Passwort. Speichert dein iPhone es im Schlüsselbund, füllt Face ID es beim Öffnen aus.</p><form id="anlegen">${zwei}${fehler}<button class="knopf">Palast anlegen</button></form><div class="reihe" style="gap:0 22px"><button class="textlink" data-tu="demo">Mit Beispielträumen ansehen</button><button class="textlink" data-tu="verbinde">Mit anderem Gerät verbinden</button><button class="textlink" data-tu="wiederher">Sicherung wiederherstellen</button></div>`,
    sperre: h`<h1 tabindex="-1">Gedankenpalast</h1><form id="oeffnen"><input class="feld" type="password" id="pw" autocomplete="current-password" placeholder="Passwort" aria-label="Passwort" required>${fehler}<button class="knopf">Öffnen</button></form><button class="textlink" data-tu="mitcode">Passwort vergessen</button>`,
    code: h`<h1 tabindex="-1">Mit Code öffnen</h1><p>Gib den Wiederherstellungscode ein und wähle ein neues Passwort.</p><form id="mitcodeform"><input class="feld" id="code" placeholder="Wiederherstellungscode" aria-label="Wiederherstellungscode" autocomplete="off" autocapitalize="characters" spellcheck="false" required>${zwei}${fehler}<button class="knopf">Öffnen</button></form><button class="textlink" data-tu="mitpw">Zurück zum Passwort</button>`,
    verbinden: h`<h1 tabindex="-1">Gerät verbinden</h1><p>Hol deinen Palast auf dieses Gerät. Den Abgleich richtest du vorher auf dem ersten Gerät ein, unter Einstellungen.</p><form id="verbindenform"><input class="feld" type="password" id="pw" autocomplete="current-password" placeholder="Passwort deines Palasts" aria-label="Passwort deines Palasts" required>${abFelder()}${fehler}<button class="knopf">Verbinden</button></form><button class="textlink" data-tu="start">Abbrechen</button>`,
    datei: h`<h1 tabindex="-1">Sicherung öffnen</h1><p>Wähle die Datei und gib das Passwort oder den Wiederherstellungscode ein, der bei der Sicherung galt.</p><form id="dateiform"><input class="feld" type="file" id="datei" accept=".json,application/json" aria-label="Sicherungsdatei"><input class="feld" type="password" id="pw" autocomplete="current-password" placeholder="Passwort oder Code" aria-label="Passwort oder Code" required>${fehler}<button class="knopf">Wiederherstellen</button></form><button class="textlink" data-tu="start">Abbrechen</button>`,
  }[art];
  app.innerHTML = teil(h`<div class="start"><img src="img/saal.webp" alt="">${s}</div>`);
  if (art === 'sperre') $('#pw').focus();
}
const begruessung = () => startSeite('neu');
async function start() {
  if (!crypto?.subtle || !window.indexedDB) { app.innerHTML = '<div class="start"><h1>Gedankenpalast</h1><p>Dieser Browser kann hier nicht verschlüsselt speichern. Öffne die App über https.</p></div>'; return; }
  startSeite(await D.kopfLesen() ? 'sperre' : 'neu');
}

/* ---------- Ereignisse ---------- */
const fehlerZeigen = x => { console.error(x?.name, x?.message); const e = $('#fehler'); const text = x instanceof Hinweis ? x.message : x?.name === 'OperationError' ? 'Das passt nicht. Bitte noch einmal versuchen.' : 'Das hat nicht geklappt. Bitte noch einmal versuchen.'; e ? e.textContent = text : melde(text); };
// Antippen des Reglers in der Mitte ändert den Wert nicht, zählt aber als Angabe. Wischen zum Scrollen endet mit pointercancel und zählt nicht.
document.addEventListener('pointerup', ev => { if (ed && ev.target.id === 'steuer') stelleSteuerung(ev.target); });
document.addEventListener('click', async ev => {
  const a = ev.target.closest('a[href^="#/"]'), b = ev.target.closest('[data-tu]');
  if (ev.target === blatt) return blatt.close();
  if (b) { ev.preventDefault(); try { await A[b.dataset.tu]?.(b); } catch (x) { fehlerZeigen(x); } }
  else if (a && !ev.metaKey && !ev.ctrlKey) { ev.preventDefault(); const y = scrollY, ersetze = 'ersetze' in a.dataset; if (a.getAttribute('href').startsWith('#/traum/')) auswahlIds = kontexte.get(a.closest('[data-kontext]')?.dataset.kontext)?.map(t => t.id) || null; geh(a.getAttribute('href'), ersetze); if (ersetze) scrollTo(0, y); }
});
document.addEventListener('submit', async ev => {
  ev.preventDefault(); const f = ev.target, k = f.querySelector('button:not([type=button])'); if (k?.disabled) return;
  if (k) k.disabled = true; if ($('#fehler')) $('#fehler').textContent = '';
  try { await F[f.id]?.(f); } catch (x) { fehlerZeigen(x); } finally { if (k) k.disabled = false; }
});
document.addEventListener('input', ev => {
  const e = ev.target;
  if (ed && e.id === 'text') { ed.t = { ...ed.t, text: e.value }; passeAn(); geschrieben(); }
  else if (ed && e.dataset.feld === 'datum') { if (e.value) { ed.datum = e.value; $('#zur-nacht').href = '#/nacht/' + e.value; geschrieben(); } }
  else if (ed && e.dataset.feld) { ed.t = { ...ed.t, [e.dataset.feld]: e.value }; geschrieben(); }
  else if (ed && e.id === 'steuer') stelleSteuerung(e);
  else if (e.id === 'suchfeld') { sf.q = e.value; sf.weit = false; sf.n = 30; clearTimeout(sucheTreffer.t); sucheTreffer.t = setTimeout(sucheTreffer, 120); }
});
document.addEventListener('change', async ev => {
  const e = ev.target;
  if (e.dataset.filter) { sf[e.dataset.filter] = e.value; sf.n = 30; sucheTreffer(); }
  if (e.id === 'im-datei' && e.files[0]) { try { importVorschau(I.dekodiere(await e.files[0].arrayBuffer())); } catch (x) { im = null; $('#im-vorschau').innerHTML = teil(h`<p class="fehlertext">${x.message}</p>`); } }
  if (e.id === 'datei' && e.files[0]) try { datei = D.liesSicherung(await e.files[0].text()); $('#fehler').textContent = ''; } catch (x) { datei = null; $('#fehler').textContent = x.message; }
});
addEventListener('hashchange', () => zeige());
document.addEventListener('keydown', ev => {
  if (!lese || blatt.open || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key === 'ArrowRight') lese.dreh(1); else if (ev.key === 'ArrowLeft') lese.dreh(-1);
  else if (ev.key === 'Escape') zeigeLeiste(false); else if (ev.key === 'Tab' && !leisteAn) zeigeLeiste(true);
  else if (ev.code === 'Space' && !ev.target.closest('button')) { ev.preventDefault(); zeigeLeiste(!leisteAn); }
});
let wegSeit = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { wegSeit = Date.now(); if (S && !S.demo) merke.setze('weg', wegSeit); document.documentElement.classList.add('verdeckt'); if (ed) sichereEntwurf().then(() => gleicheAb()).catch(() => {}); else gleicheAb(); if (S && !S.demo && merke.lies('sperre', '5') === '0') sperre(); return; }
  if (S?.raum && wegSeit && Date.now() - wegSeit > RAUM_FRIST) raumWechsel(false);
  document.documentElement.classList.remove('verdeckt');
  if (S && !S.demo && wegSeit && Date.now() - wegSeit > merke.lies('sperre', '5') * 6e4) sperre(); else { if (S && !S.demo && !ed && !blatt.open && wegSeit && Date.now() - wegSeit > KURZ_WEG && location.hash !== '#/') geh('#/', true); plane(100); }
});
addEventListener('online', () => plane(500));
setInterval(() => { if (ab && !document.hidden) gleicheAb(); }, 45_000);
history.scrollRestoration = 'manual';
if (new URLSearchParams(location.search).has('demo')) A.demo(); else start().catch(fehlerZeigen);
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  const sw = navigator.serviceWorker, hatte = !!sw.controller;
  // Neue Version: gesperrt sofort neu laden, sonst erst beim nächsten Öffnen, damit nichts Getipptes verloren geht.
  sw.addEventListener('controllerchange', () => { if (!hatte) return; if (!S && ![...document.querySelectorAll('input')].some(x => x.value)) location.reload(); else if (S) melde('Neue Version geladen. Sie gilt beim nächsten Öffnen.'); });
  sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
}
