// Lesemodus: eine Buchseite zum Umblättern. Kennt nur das Papier, nicht den Bestand. Vorrätig sind höchstens zwei Seiten.
const EIN = (n, k, t) => { const e = document.createElement(n); if (k) e.className = k; if (t != null) e.textContent = t; return e; };
const RUHIG = matchMedia('(prefers-reduced-motion: reduce)');

/* opts: ids, id, hole(id) -> { datum, titel, text, mond, band }, gewechselt(id, k), leiste(sichtbar), ton() */
export function buch(ort, opts) {
  let ids = opts.ids, k = ids.indexOf(opts.id), aktiv = 0, zug = null, laeuft = false, p = 0, richtung = 1, weg = false, akustik;
  const seiten = [EIN('article', 'blattseite'), EIN('article', 'blattseite')], schatten = EIN('div', 'blattschatten'), falz = EIN('div', 'blattfalz');
  schatten.hidden = falz.hidden = true; ort.prepend(seiten[0], seiten[1], schatten, falz);

  function fuelle(el, n) {
    const t = opts.hole(ids[n]), rolle = EIN('section', 'blattrolle'), s = EIN('div', 'blattinhalt'), schmuck = EIN('div', 'blattschmuck'), text = EIN('p', 'blatttext', t.text), fuss = EIN('footer');
    schmuck.innerHTML = t.mond; if (t.band) s.append(EIN('div', 'blattband'));
    if (!t.text.trim()) { text.textContent = 'Zu diesem Traum gibt es noch keinen Text.'; text.classList.add('leer'); }
    else if (/^\p{Lu}/u.test(t.text) && t.text.split('\n')[0].length > 90) text.classList.add('initiale');
    fuss.append('◇', EIN('span', '', `${n + 1} / ${ids.length}`), '◇');
    s.append(schmuck, EIN('time', '', t.datum), EIN('h1', '', t.titel), text, fuss); rolle.append(s); el.replaceChildren(rolle);
    rolle.addEventListener('scroll', () => { if (rolle.scrollTop > 12) opts.leiste(false); }, { passive: true });
  }
  function ruhe() {
    p = 0; schatten.hidden = falz.hidden = true;
    const a = seiten[aktiv], b = seiten[1 - aktiv];
    a.style.cssText = 'z-index:1'; a.inert = false; b.replaceChildren(); b.style.cssText = 'z-index:0;visibility:hidden'; b.inert = true;
  }
  // Vorwärts hebt sich die aktuelle Seite ab, rückwärts legt sich die vorige wieder darüber.
  function bereit(r) {
    if (!ids[k + r]) return false;
    richtung = r; const a = seiten[aktiv], b = seiten[1 - aktiv]; fuelle(b, k + r);
    a.style.cssText = 'z-index:' + (r > 0 || RUHIG.matches ? 3 : 1); b.style.cssText = 'z-index:' + (r > 0 || RUHIG.matches ? 1 : 3); zeichne(0); return true;
  }
  function zeichne(t) {
    p = t; if (RUHIG.matches) return;
    const oben = richtung > 0 ? seiten[aktiv] : seiten[1 - aktiv], u = richtung > 0 ? t : 1 - t, x = 100 * (1 - u), bogen = 19 * Math.sin(Math.PI * u), breite = 1.75 * bogen, kante = [], lippe = [];
    for (let j = 0; j <= 24; j++) { const y = j / 24, v = x + bogen * (1 - 2 * y + .2 * Math.sin(y * 6.283)); kante.push(`${v}% ${y * 100}%`); lippe.unshift(`${v - breite * (.18 + .82 * y ** 1.3)}% ${y * 100}%`); }
    oben.style.clipPath = `polygon(0% 0%,${kante},0% 100%)`; falz.hidden = schatten.hidden = u <= 0 || u >= 1; falz.style.clipPath = `polygon(${kante.concat(lippe)})`;
    const winkel = 90 + Math.atan(2 * bogen * .01 * ort.clientWidth / ort.clientHeight) * 180 / Math.PI, mitte = (x + bogen) / (100 + 2 * bogen) * 100;
    falz.style.setProperty('--winkel', winkel + 'deg'); [.85, .52, .24, 0].forEach((f, j) => falz.style.setProperty('--' + 'abcd'[j], mitte - breite * f * .8 + '%'));
    schatten.style.background = `linear-gradient(${winkel}deg, #0008 ${mitte}%, transparent ${mitte + bogen * 1.1}%)`;
  }
  function rascheln() {
    if (!opts.ton()) return; navigator.vibrate?.(8);
    try {
      akustik ??= new AudioContext(); akustik.resume(); const c = akustik, b = c.createBuffer(1, Math.floor(c.sampleRate * .24), c.sampleRate), d = b.getChannelData(0);
      for (let j = 0; j < d.length; j++) d[j] = (Math.random() - .5) * Math.sin(Math.PI * j / d.length) ** 2;
      const q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); q.buffer = b; f.type = 'bandpass'; f.frequency.value = 1300; f.frequency.linearRampToValueAtTime(4200, c.currentTime + .22); g.gain.value = .085; q.connect(f).connect(g).connect(c.destination); q.start();
    } catch {}
  }
  function beende(ja) {
    laeuft = true; const von = p, bis = ja ? 1 : 0, dauer = 170 + 260 * Math.abs(bis - von); let start;
    if (ja) rascheln();
    const bild = z => {
      if (weg) return; start ??= z; const t = RUHIG.matches ? 1 : Math.min(1, (z - start) / dauer); zeichne(von + (bis - von) * (1 - (1 - t) ** 3));
      if (t < 1) return requestAnimationFrame(bild);
      if (ja) { k += richtung; aktiv = 1 - aktiv; }
      ruhe(); laeuft = false; if (ja) opts.gewechselt(ids[k], k);
    };
    requestAnimationFrame(bild);
  }
  const dreh = r => { if (laeuft || zug?.zieht || !bereit(r)) return false; zug = null; beende(true); return true; };

  ort.addEventListener('pointerdown', e => {
    if (!e.isPrimary) { if (zug?.zieht) beende(false); zug = null; return; }
    if (laeuft || e.button || e.target.closest('button, a, input') || visualViewport?.scale > 1.05) return;
    const maus = e.pointerType === 'mouse';
    if (!maus && e.clientX < 22) return; // Rand gehört der Zurück-Geste des iPhones
    zug = { x: e.clientX, y: e.clientY, id: e.pointerId, um: performance.now(), auswahl: !!String(getSelection()), nurText: maus && !!e.target.closest('p, h1') };
  });
  ort.addEventListener('pointermove', e => {
    if (zug?.id !== e.pointerId) return;
    const dx = zug.x - e.clientX, dy = zug.y - e.clientY;
    if (!zug.zieht) {
      if (Math.hypot(dx, dy) < 10) return;
      // Langes Drücken markiert Text, senkrecht wird gescrollt, die Maus markiert auf dem Text.
      if (zug.nurText || zug.auswahl || performance.now() - zug.um > 450 && String(getSelection()) || Math.abs(dx) < 1.3 * Math.abs(dy) || !bereit(Math.sign(dx))) { zug = null; return; }
      zug.zieht = true; if (e.pointerType === 'mouse') try { ort.setPointerCapture(e.pointerId); } catch {} getSelection()?.removeAllRanges(); ort.classList.add('zieht'); opts.leiste(false);
    }
    zeichne(Math.min(1, Math.max(0, richtung * dx / ort.clientWidth)));
  });
  const ende = e => {
    // Finger hängen von selbst an der berührten Stelle. Gibt ein Kindelement sie ab, ist das kein Abbruch.
    if (zug?.id !== e.pointerId || (e.type === 'lostpointercapture' && e.target !== ort)) return; const z = zug, dauer = performance.now() - z.um; zug = null; ort.classList.remove('zieht');
    if (z.zieht) beende(e.type === 'pointerup' && (p > .32 || (p > .13 && dauer < 230)));
    else if (e.type === 'pointerup' && dauer < 450 && !z.auswahl && !String(getSelection())) opts.leiste();
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) ort.addEventListener(n, ende);

  fuelle(seiten[0], k); ruhe();
  return {
    dreh, get id() { return ids[k]; }, get k() { return k; }, get anzahl() { return ids.length; }, get beschaeftigt() { return laeuft || !!zug?.zieht; },
    get rolle() { return seiten[aktiv].firstChild?.scrollTop || 0; }, set rolle(y) { if (seiten[aktiv].firstChild) seiten[aktiv].firstChild.scrollTop = y; },
    zu() { weg = true; zug = null; akustik?.close().catch(() => {}); for (const s of seiten) s.replaceChildren(); },
  };
}
