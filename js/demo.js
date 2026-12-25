// Erfundene Träume zum Ausprobieren. Sie bleiben im Arbeitsspeicher und werden nie abgelegt.
import { baueIndex, finde, zerlege, tag } from './regeln.js';
const MOTIVE = [
  ['Alte Wohnung', 'ort', ['alten Wohnung'], 3, 'Wenn ich in meiner früheren Wohnung bin, frage ich mich, wie ich hierhergekommen bin.'], ['Schule', 'ort', [], 7], ['See', 'ort', [], 0], ['Bahnhof', 'ort', [], 9], ['Bibliothek', 'ort', [], 8],
  ['Wald', 'ort', [], 2], ['Hotel', 'ort', [], 5], ['Brücke', 'ort', [], 6],
  ['Mara', 'person', []], ['Großvater', 'person', []], ['Jonas', 'person', []], ['Fremder', 'person', ['Fremden']],
  ['Weglaufen', 'handlung', ['weglief', 'rannte']], ['Fliegen', 'handlung', ['flog']], ['Zu spät kommen', 'handlung', ['zu spät']], ['Fallen', 'handlung', ['fiel']], ['Suchen', 'handlung', ['suchte']],
  ['Wasser', 'symbol', []], ['Hochwasser', 'symbol', []], ['Aufzug', 'symbol', []], ['Mond', 'symbol', []], ['Schlüssel', 'symbol', []], ['Zähne', 'symbol', []], ['Hund', 'symbol', []],
];
const ORT = [['Ich war wieder in der alten Wohnung', 0], ['Ich stand in der Schule', 1], ['Ich saß an einem See', 2], ['Alles spielte an einem Bahnhof', 3], ['Ich lief durch eine Bibliothek ohne Decke', 4], ['Ich ging durch einen Wald', 5], ['Wir wohnten in einem Hotel mit endlosen Fluren', 6], ['Ich überquerte eine Brücke', 7]];
const TUT = ['und rannte, ohne zu wissen wovor.', 'und flog knapp über dem Boden.', 'und kam zu spät zu einer Prüfung.', 'und suchte etwas, das ich nicht benennen konnte.', 'und fiel, aber ganz langsam.', 'und wartete.', 'und alles war still.'];
const WER = ['Mara war da und sagte kein Wort.', 'Mein Großvater saß am Fenster und lachte.', 'Neben mir lief Jonas, viel jünger als heute.', 'Ein Fremder kannte meinen Namen.', '', '', ''];
const DING = ['Überall stand Wasser, klar und warm.', 'Dann kam das Hochwasser bis zur Treppe.', 'Der Aufzug fuhr seitwärts.', 'Der Mond war doppelt so groß wie sonst.', 'In meiner Tasche lag ein Schlüssel aus Glas.', 'Meine Zähne waren locker.', 'Ein Hund folgte mir durch jede Tür.', 'Da war kein Wasser, nur Sand.', 'Die Treppe hörte nicht auf.', 'Am Ende stand eine Laterne auf der Treppe.', ''];
const KLAR = ['Ich sah auf meine Hände und wusste, dass ich träume.', 'Die Uhr zeigte zweimal etwas anderes, da wurde mir klar, dass das ein Traum ist.'];
const SCHLUSS = ['Dann bin ich aufgewacht.', 'Mehr weiß ich nicht.', 'Das Licht war orange, wie kurz vor einem Gewitter.', 'Es roch nach Regen.', ''];
export function demo(n = 160) {
  let s = 4711; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, w = l => l[Math.floor(r() * l.length)];
  const jetzt = Date.now(), schritt = n > 400 ? 1.4 : 2.1, start = new Date(jetzt - n * schritt * 864e5).toISOString();
  const motive = MOTIVE.map(([name, typ, varianten, bild, zeichen], i) => ({ id: 'dm' + i, art: 'motiv', name, typ, varianten, bild: bild ?? 0, zeichen: zeichen || '', favorit: !!zeichen, ober: null, pos: i, seit: start, rueckwirkend: true }));
  const id = x => motive.find(m => m.name === x).id;
  for (const k of ['See', 'Hochwasser']) motive.find(m => m.name === k).ober = id('Wasser');
  const index = baueIndex(motive), naechte = new Map(), traeume = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(jetzt - i * schritt * 864e5 - r() * 3e7); d.setHours(4 + Math.floor(r() * 4), Math.floor(r() * 60));
    const o = ORT[Math.floor(r() * r() * ORT.length)], ti = o[1] === 0 && r() < .5 ? TUT[0] : w(TUT), luzid = r() < (ti === TUT[1] ? .4 : .12) ? 'luzid' : r() < .12 ? 'verdacht' : r() < .2 ? 'unklar' : 'nicht';
    const text = [`${o[0]} ${ti}`, w(WER), w(DING), luzid === 'luzid' ? w(KLAR) : '', w(SCHLUSS)].filter(Boolean).join(' '), datum = tag(d);
    const links = [...new Map(finde(zerlege(text), index).filter(f => !f.unsicher).map(f => [f.id, f])).values()].map(f => ({ motiv: f.id, status: 'bestaetigt', stelle: text.slice(f.von, f.bis) }));
    if (!naechte.has(datum)) naechte.set(datum, { id: 'dn' + datum, art: 'nacht', datum, zone: 'Europe/Berlin', ohne: false, versuche: r() < .2 ? [{ technik: w(['WILD', 'MILD', 'WBTB']), zeit: '04:30' }] : [] });
    traeume.push({ id: 'dt' + i, art: 'traum', nacht: 'dn' + datum, titel: '', text, zeit: d.toISOString(), geaendert: null, klarheit: 1 + Math.floor(r() * 5), luzid, kontrolle: luzid === 'luzid' ? w(['keine', 'etwas', 'viel']) : null,
      gefuehle: r() < .75 ? [w(['Angst', 'Freude', 'Staunen', 'Ruhe', 'Trauer', 'Sehnsucht'])] : [], notiz: '', deutung: '', links: i < 3 ? [] : links });
  }
  return [...motive, ...naechte.values(), ...traeume];
}
