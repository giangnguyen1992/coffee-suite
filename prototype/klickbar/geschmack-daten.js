// PROTOTYP, Ticket #43. Zeugnisse, Geschmackskarte und Lieblingsecke als reine Rechnung, ohne Darstellung. Alles erfunden.
const URTEILE = [{ id: 'immer', name: 'Immer wieder', st: 'sieg' }, { id: 'gern', name: 'Gern mal', st: 'wartet' }, { id: 'nicht', name: 'Nicht nochmal', st: 'pech' }];
const urteilName = (u) => URTEILE.find((x) => x.id === u)?.name;
const AUFBEREITUNG = { fuchsbau: 'gewaschen', sonntag: 'gewaschen', pause: 'natürlich', flaschenpost: 'honey', nordlicht: 'natürlich', kiruna: 'gewaschen', nachtruhe: 'gewaschen' };
// Ein Eintrag je Person und Packung. x: 0 schokoladig bis 1 fruchtig, y: 0 mild bis 1 kräftig
const zeugnis = (p, b, x, y, urteil, tag, nr = 1, von = '') => ({ p, b, nr, x, y, urteil, tag, von });
const ZEUGNISSE = [
  zeugnis('giang', 'fuchsbau', 0.44, 0.52, 'gern', '24.11.'), zeugnis('giang', 'nordlicht', 0.33, 0.6, 'gern', '12.10.'), zeugnis('giang', 'sonntag', 0.86, 0.26, 'nicht', '25.9.'), zeugnis('giang', 'pause', 0.58, 0.47, 'gern', '30.8.', 1, 'Claude'), zeugnis('giang', 'flaschenpost', 0.7, 0.36, 'gern', '26.7.'), zeugnis('giang', 'dreiklang', 0.14, 0.73, 'immer', '28.6.'), zeugnis('giang', 'ohnename', 0.22, 0.84, 'immer', '2.6.'),
  zeugnis('helena', 'fuchsbau', 0.52, 0.4, 'gern', '24.11.'), zeugnis('helena', 'nordlicht', 0.45, 0.33, 'immer', '12.10.'), zeugnis('helena', 'sonntag', 0.86, 0.42, 'immer', '25.9.'), zeugnis('helena', 'pause', 0.71, 0.36, 'immer', '30.8.'), zeugnis('helena', 'flaschenpost', 0.77, 0.27, 'immer', '26.7.', 1, 'Claude'), zeugnis('helena', 'dreiklang', 0.1, 0.8, 'nicht', '28.6.'), zeugnis('helena', 'ohnename', 0.19, 0.9, 'nicht', '2.6.'),
];
const PACKUNG = { nordlicht: 2 }; // Wievielte Tüte dieser Bohne
const packungNr = (b) => PACKUNG[b] ?? 1;
const eintrag = (p, b, nr = packungNr(b)) => ZEUGNISSE.find((x) => x.p === p && x.b === b && x.nr === nr);
const fertigZ = (e) => !!e && e.x !== null && !!e.urteil;
const holeEintrag = (p, b) => eintrag(p, b) ?? (ZEUGNISSE.unshift({ p, b, nr: packungNr(b), x: null, y: null, urteil: null, tag: 'heute', von: '' }), ZEUGNISSE[0]);
// Auf der Karte zählt das jüngste vollständige Zeugnis je Bohne
const juengste = (p, ohne) => { const da = new Set(), l = []; for (const e of [...ZEUGNISSE].sort((a, b) => b.nr - a.nr)) if (e.p === p && fertigZ(e) && !(e.b === ohne && e.nr === packungNr(ohne)) && !da.has(e.b)) { da.add(e.b); l.push(e); } return l; };
const istTraum = (p, b) => { const l = ZEUGNISSE.filter((e) => e.p === p && e.b === b && e.urteil).sort((x, y) => y.nr - x.nr); return l.length > 1 && l[0].urteil === 'immer' && l[1].urteil === 'immer'; };
const traumVon = (b) => PERSONEN.filter((p) => istTraum(p.id, b));

const ERINNERUNG = { giang: ['14 Shots, 3 Duelle', 'Bester: Flat White, 34 g, 93 °C', 'Zuletzt: „passt so“'], helena: ['11 Shots, 3 Duelle', 'Bester: Cappuccino, 32 g, 91 °C', 'Zuletzt: „geht in der Milch unter“'] };
const STECKBRIEF = {
  giang: { kopf: 'Schokolade, Nuss und ordentlich Wumms.', text: ['Am liebsten magst du kräftige, dunkle Bohnen, die nach Kakao, Lakritz und Walnuss schmecken.', 'Im Flat White dürfen sie ruhig herb sein, dort überdeckt die Milch viel.', 'Fruchtige Bohnen findest du nett, kaufst sie aber selten nach.', 'Helle Röstungen mit Zitrus waren bisher nichts für dich.', 'Mischungen mit etwas Robusta kommen bei dir gut an.', 'Unsicher: Sonntagskind war deine einzige helle Bohne. Eine zweite würde zeigen, ob es an der Röstung lag.'] },
  helena: { kopf: 'Beeren und Blüten, aber bitte sanft.', text: ['Du magst fruchtige Bohnen, die weich bleiben: Blaubeere, Mandarine, Honig.', 'Äthiopien und Costa Rica lagen dreimal von dreimal richtig.', 'Im Cappuccino darf es etwas schokoladiger sein, das zeigt Nordlicht.', 'Dunkle Röstungen sind dir zu bitter.', 'Unsicher: Bohnen aus Kenia hattest du noch nie, sie sind oft fruchtig, aber spitzer.'] },
};
// Mahlgrad der Packungen: [Tage nach der Röstung, Wert]. Der letzte Punkt ist heute oder der letzte Tag der Tüte
const MAHLWEG = { nordlicht: { jetzt: [[12, 15.5], [14, 15], [19, 14.5], [22, 14.5]], davor: [[9, 16], [10, 15.5], [16, 15], [21, 14.5], [27, 14], [31, 14]] } };

// Worte für eine Stelle. Dieselben würde Claude im Gespräch benutzen.
function stelleInWorten(x, y) {
  const s = (v, a, b) => { const d = Math.abs(v - 0.5); return d < 0.09 ? '' : `${d < 0.22 ? 'eher ' : d < 0.38 ? '' : 'sehr '}${v < 0.5 ? a : b}`; };
  return [s(x, 'schokoladig', 'fruchtig'), s(y, 'mild', 'kräftig')].filter(Boolean).join(', ') || 'genau dazwischen';
}
const nachbar = (liste, x, y) => { const n = liste.map((e) => [Math.hypot(e.x - x, (e.y - y) * 0.7), e]).sort((a, b) => a[0] - b[0])[0]; return n && n[0] < 0.13 ? n[1] : null; };

// Für die Lesbarkeit: erfundene Bohnen, bis die Karte n Punkte hat
const VOR = ['Nebel', 'Hafen', 'Anker', 'Wander', 'Morgen', 'Sturm', 'Kiosk', 'Mond', 'Kachel', 'Garten', 'Fähr', 'Ufer'], NACH = ['krähe', 'licht', 'mann', 'glück', 'bande', 'pfote', 'zeit', 'kante', 'lied'];
const PROBEN = {};
function geschmackListe(p, n) {
  const echt = juengste(p).map((e) => { const b = bohne(e.b); return { ...e, name: b.name, roesterei: b.roesterei, grad: b.grad, art: AUFBEREITUNG[b.id] ?? '', laender: b.laender, traum: istTraum(p, b.id) }; });
  if (!n) return echt; if (n <= echt.length) return echt.slice(0, n);
  const mehr = PROBEN[p] ??= (() => { const r = wuerfel(p === 'giang' ? 41 : 97), lieb = p === 'giang' ? [[0.22, 0.72], [0.6, 0.62]] : [[0.76, 0.34], [0.42, 0.24]], g = () => (r() + r() + r()) / 3 - 0.5;
    return Array.from({ length: 100 }, (_, i) => {
      const q = r(), m = q < 0.4 ? lieb[0] : q < 0.55 ? lieb[1] : [0.5, 0.5], w = q < 0.55 ? 0.42 : 1.25, x = Math.min(0.97, Math.max(0.03, m[0] + g() * w)), y = Math.min(0.97, Math.max(0.03, m[1] + g() * w));
      const d = Math.min(Math.hypot(x - lieb[0][0], y - lieb[0][1]), Math.hypot(x - lieb[1][0], y - lieb[1][1]) + 0.06) + (r() - 0.5) * 0.16, dunkel = (1 - x) * 0.6 + y * 0.4 + (r() - 0.5) * 0.3;
      const laender = r() < 0.16 ? ['BR', 'ET'] : [x > 0.55 ? ['ET', 'KE', 'CR', 'RW', 'CO'][Math.floor(r() * 5)] : ['BR', 'IN', 'ID', 'HN', 'GT', 'CO'][Math.floor(r() * 6)]];
      return { p, b: `probe${i}`, x, y, urteil: d < 0.13 ? 'immer' : d < 0.36 ? 'gern' : 'nicht', tag: '', von: r() < 0.3 ? 'Claude' : '', name: `${VOR[(i * 5 + (p === 'giang' ? 0 : 3)) % 12]}${NACH[(i * 7 + Math.floor(i / 12)) % 9]}`, roesterei: ['Kutterkaffee', 'Halbmond', 'Fjordlabor'][i % 3], grad: dunkel > 0.62 ? 'dunkel' : dunkel > 0.4 ? 'mittel' : 'hell', art: r() < 0.12 ? '' : x > 0.6 ? ['natürlich', 'honey', 'gewaschen'][Math.floor(r() * 3)] : ['gewaschen', 'gewaschen', 'natürlich'][Math.floor(r() * 3)], laender, traum: false };
    }); })();
  return [...echt, ...mehr.slice(0, n - echt.length)];
}
const TEILNAME = { a: 'Amerika', f: 'Afrika', s: 'Asien' };
const erdteil = (l) => { const t = new Set(l.map((k) => WELT.laender[k]?.teil ?? 'a')); return !l.length ? '' : t.size > 1 ? 'Mischung' : TEILNAME[[...t][0]]; };

// Lieblingsecke: Dichte der „Immer wieder“-Bohnen, davon eine Höhenlinie. Ein Ausreißer allein ergibt keine Ecke.
function lieblingsecke(liste) {
  const l = liste.filter((e) => e.urteil === 'immer'); if (l.length < 3) return null;
  const N = 46, R = 0.24, s = 2 * 0.105 ** 2, at = (i) => -R / 2 + (i / N) * (1 + R), f = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) f.push(l.reduce((a, e) => a + Math.exp(-((e.x - at(i)) ** 2 + (e.y - at(j)) ** 2) / s), 0));
  const max = Math.max(...f), T = Math.max(1.12, max * 0.3); if (max <= T) return null;
  const v = (i, j) => f[j * (N + 1) + i], zw = (a, b) => (T - a) / (b - a), naechster = new Map(), k = (p) => p.map((q) => q.toFixed(4)).join();
  // Jede Zelle liefert Strecken, bei denen das Innere immer links liegt. So lassen sie sich zu Schleifen verketten.
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const e = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], w = e.map(([a, b]) => v(a, b)), rein = [], raus = [];
    for (let n = 0; n < 4; n++) { const m = (n + 1) % 4; if (w[n] > T === w[m] > T) continue; const q = zw(w[n], w[m]), p = [at(e[n][0] + (e[m][0] - e[n][0]) * q), at(e[n][1] + (e[m][1] - e[n][1]) * q)]; (w[n] > T ? raus : rein).push(p); }
    raus.forEach((p, n) => naechster.set(k(p), rein[n]));
  }
  const inseln = []; while (naechster.size) { const start = naechster.keys().next().value; let q = start; const p = []; while (naechster.has(q)) { const n = naechster.get(q); naechster.delete(q); p.push(n); q = k(n); } if (p.length > 6) inseln.push(p); }
  const X = (q) => `${(q[0] * 100).toFixed(1)} ${((1 - q[1]) * 100).toFixed(1)}`, mitte = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  inseln.sort((a, b) => b.length - a.length); if (!inseln.length) return null;
  const m = inseln[0].reduce((a, q) => [a[0] + q[0] / inseln[0].length, a[1] + q[1] / inseln[0].length], [0, 0]), oben = Math.max(...inseln[0].map((q) => q[1]));
  return { d: inseln.map((p) => `M${X(mitte(p.at(-1), p[0]))}${p.map((q, i) => `Q${X(q)} ${X(mitte(q, p[(i + 1) % p.length]))}`).join('')}Z`).join(''), x: m[0], y: m[1], oben, inseln: inseln.length };
}
