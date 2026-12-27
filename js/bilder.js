// Türbilder (von Astra, img/tuer-*.webp) und Symbole. Reihenfolge nie ändern, die Motive merken sich die Nummer.
const B = [['See', 'see'], ['Treppe', 'treppe'], ['Wald', 'wald'], ['Haus mit Licht', 'haus'], ['Berge', 'berge'], ['Flur mit Tür', 'flur'], ['Brücke', 'bruecke'], ['Turm', 'turm'], ['Bibliothek', 'bibliothek'], ['Gleise', 'gleise'], ['Garten', 'garten'], ['Sternenhimmel', 'sterne']];
export const TUEREN = B.map(b => b[0]);
export const szene = i => `img/tuer-${(B[i % B.length] || B[0])[1]}.webp`;
export const tuer = i => `<span class="tuerbild"><img src="${szene(i)}" alt="" width="800" height="1000" decoding="async"></span>`;
const I = {
  palast: '<path d="M4 21V11a8 8 0 0 1 16 0v10M9 21v-8a3 3 0 0 1 6 0v8M2.5 21h19"/>', regal: '<path d="M3 20.5h18M5 20V6h3.5v14M8.5 20V3.5H12V20M12.5 8l3.3-.9 3.4 12.6-3.3.8z"/>',
  muster: '<path d="M5 17l5-9 5 5 4-8"/><circle cx="5" cy="17" r="1.8"/><circle cx="10" cy="8" r="1.8"/><circle cx="15" cy="13" r="1.8"/><circle cx="19" cy="5" r="1.8"/>', suche: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  zurueck: '<path d="M15 5l-7 7 7 7"/>', weiter: '<path d="M9 5l7 7-7 7"/>', zu: '<path d="M6 6l12 12M18 6L6 18"/>', mehr: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>',
  schloss: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', mond: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>', hoch: '<path d="M6 14l6-6 6 6"/>', runter: '<path d="M6 10l6 6 6-6"/>', stift: '<path d="M4.5 19.5l1-4.2L16.2 4.6a1.8 1.8 0 0 1 2.6 0l.6.6a1.8 1.8 0 0 1 0 2.6L8.7 18.5z"/><path d="M14.2 6.6l3.2 3.2"/>', feder: '<path d="M4 20c2-8 7-14 16-16-1 8-6 12-13 12M4 20l6-7"/>',
};
export const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
