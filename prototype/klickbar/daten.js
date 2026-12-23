// PROTOTYP. Alles erfunden und nur im Speicher. Kennt keine Darstellung.
const zahl = (n, k = 1) => n.toFixed(k).replace('.', ',');
const wuerfel = (s) => { s = (s * 7919 + 13) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const streu = (t) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100003, 7);

const GETRAENKE = [{ id: 'flat', name: 'Flat White', milch: 1 }, { id: 'capp', name: 'Cappuccino', milch: 1 }, { id: 'latte', name: 'Latte', milch: 1 }, { id: 'esp', name: 'Espresso', milch: 0 }];
const getraenk = (id) => GETRAENKE.find((g) => g.id === id);
const BOHNEN = [
  { id: 'nordlicht', name: 'Nordlicht', roesterei: 'Kutterkaffee', grad: 'mittel', worte: ['Kakao', 'Haselnuss', 'Kirsche'], laender: ['BR', 'ET'], sorte: '80 % Arabica, 20 % Robusta', geroestet: '2.12.2026', geoeffnet: '14.12.2026', mahl: 14.5, zustand: 'offen', pastell: '#bfe3f5', foto: ['#20376b', '#ffd53d'] },
  { id: 'gustav', name: 'Gustav Gans', roesterei: 'Halbmond', grad: 'dunkel', worte: ['Zartbitter', 'Karamell'], laender: ['IN'], sorte: '60 % Arabica, 40 % Robusta', geroestet: '9.12.2026', mahl: 16, zustand: 'schrank', pastell: '#ffd9c2' },
  { id: 'kiruna', name: 'Kiruna', roesterei: 'Fjordlabor', grad: 'hell', worte: ['Jasmin', 'Pfirsich', 'Honig'], laender: ['KE'], sorte: '100 % Arabica', geroestet: '11.12.2026', mahl: 11, zustand: 'schrank', pastell: '#f6d3e3', foto: ['#e9e2d2', '#d4502b'] },
  { id: 'nachtruhe', name: 'Nachtruhe', roesterei: 'Kutterkaffee', grad: 'mittel', worte: ['Milchschokolade', 'Nougat'], laender: ['CO'], sorte: '100 % Arabica, entkoffeiniert', geroestet: '28.11.2026', mahl: 14, zustand: 'schrank', pastell: '#d9cff5' },
  { id: 'fuchsbau', name: 'Fuchsbau', roesterei: 'Halbmond', grad: 'mittel', worte: ['Orange', 'Mandel', 'Toffee'], laender: ['GT'], sorte: '100 % Arabica', geroestet: '20.10.2026', geoeffnet: '3.11.2026', mahl: 13.5, zustand: 'leer', pastell: '#d3ecc9', foto: ['#c4652a', '#fff0d0'] },
  { id: 'ohnename', name: 'Hausmischung', roesterei: '', grad: 'dunkel', worte: [], laender: [], mahl: 15.5, zustand: 'leer', pastell: '#f4e3a8' },
  // Nur für die Weltkarte (#32): viele Bohnen aus einem Land, enge Nachbarn, Mischung über drei Erdteile
  { id: 'sonntag', name: 'Sonntagskind', roesterei: 'Fjordlabor', grad: 'hell', worte: ['Bergamotte', 'Zitrone'], laender: ['ET'], sorte: '100 % Arabica', geroestet: '2.9.2026', mahl: 10.5, zustand: 'leer', pastell: '#ffe3b0' },
  { id: 'pause', name: 'Kleine Pause', roesterei: 'Halbmond', grad: 'mittel', worte: ['Blaubeere', 'Kakao'], laender: ['ET'], sorte: '100 % Arabica', geroestet: '4.8.2026', mahl: 13, zustand: 'leer', pastell: '#cfe0ff', foto: ['#3f7d5a', '#fff0d0'] },
  { id: 'flaschenpost', name: 'Flaschenpost', roesterei: 'Kutterkaffee', grad: 'mittel', worte: ['Mandarine', 'Honig'], laender: ['CR'], sorte: '100 % Arabica', geroestet: '1.7.2026', mahl: 13.5, zustand: 'leer', pastell: '#c8efe6' },
  { id: 'dreiklang', name: 'Dreiklang', roesterei: 'Halbmond', grad: 'dunkel', worte: ['Lakritz', 'Walnuss'], laender: ['BR', 'HN', 'ID'], sorte: '70 % Arabica, 30 % Robusta', geroestet: '3.6.2026', mahl: 16, zustand: 'leer', pastell: '#f9cfc4' },
];
// Kommt erst über Claudes Link dazu und ist die erste aus Peru
const NEUE = { id: 'lamapost', name: 'Lamapost', roesterei: 'Fjordlabor', grad: 'mittel', worte: ['Pflaume', 'Nougat', 'Zimt'], laender: ['PE'], sorte: '100 % Arabica', geroestet: '15.12.2026', mahl: 14, zustand: 'schrank', pastell: '#c9ecd8' };
const offeneBohne = () => BOHNEN.find((b) => b.zustand === 'offen');
const bohne = (id) => BOHNEN.find((b) => b.id === id);
const PERSONEN = [{ id: 'giang', name: 'Giang', figur: 'bohne', letztes: 'flat' }, { id: 'helena', name: 'Helena', figur: 'tropfen', letztes: 'capp' }];
const person = (id) => PERSONEN.find((p) => p.id === id);

// Geplanter Druck aus dem Fellow-Profil: [Sekunde, bar]. Nie gemessen.
const DRUCK = [[0, 0], [1, 3], [7, 3], [10, 9], [20, 9], [30, 6]];
const v = (nr, ertrag, temp, was, urteil, tag, von = 'Tipp') => ({ nr, dosis: 18, ertrag, temp, was, urteil, tag, von });
const REZEPTE = {
  'giang/flat/nordlicht': { beste: 3, versionen: [v(1, 36, 92, 'Startwerte für mittlere Röstung', 'start', '14.12.', 'App'), v(2, 34, 92, '2 g weniger in die Tasse', 'besser', '16.12.'), v(3, 34, 93, '1 °C heißer', 'besser', '19.12.'), v(4, 32, 93, '2 g weniger in die Tasse', 'offen', '22.12.')] },
  'giang/esp/nordlicht': { beste: 1, versionen: [v(1, 36, 92, 'Startwerte für mittlere Röstung', 'start', '15.12.', 'App'), v(2, 38, 92, '2 g mehr in die Tasse', 'schlechter', '18.12.')] },
  'helena/capp/nordlicht': { beste: 3, steht: true, versionen: [v(1, 36, 92, 'Startwerte für mittlere Röstung', 'start', '14.12.', 'App'), v(2, 32, 92, '4 g weniger in die Tasse', 'besser', '15.12.', 'Claude'), v(3, 32, 91, '1 °C kühler', 'besser', '17.12.'), v(4, 30, 91, '2 g weniger in die Tasse', 'gleich', '20.12.')] },
};
// Rezepte gehören zur Bohne. Startwerte je Röstgrad aus „Startwerte und Grenzen der Maschine“
const START = { hell: [45, 94, 'helle'], mittel: [36, 92, 'mittlere'], dunkel: [27, 90, 'dunkle'] };
const rezept = (p, g, b = (offeneBohne() ?? BOHNEN[0]).id) => (REZEPTE[`${p}/${g}/${b}`] ??= (([e, t, w]) => ({ beste: 1, versionen: [v(1, e, t, `Startwerte für ${w} Röstung`, 'start', 'heute', 'App')] }))(START[bohne(b).grad]));
const version = (r, nr) => r.versionen.find((x) => x.nr === nr);
const dran = (r) => version(r, r.probieren ?? r.beste);

let naechste = 1;
const s = (p, g, nr, tag, uhr, gramm, sek, urteil, mehr) => ({ id: naechste++, p, g, v: nr, tag, uhr, gramm, sek, urteil, bohne: 'nordlicht', ...mehr });
const SHOTS = [ // neueste zuerst
  s('helena', 'capp', 3, 'Heute', '7:40', 32.8, 27, 'wiederholt'),
  s('giang', 'flat', 4, 'Gestern', '8:12', 33.1, 26, 'offen'),
  s('helena', 'capp', 3, 'Gestern', '7:52', 31.6, 28, 'wiederholt'),
  s('helena', 'capp', 4, 'Sonntag, 20.12.', '10:05', 30.9, 25, 'gleich'),
  s('giang', 'flat', 3, 'Sonntag, 20.12.', '9:48', 34.6, 29, 'wiederholt'),
  s('giang', 'flat', 3, 'Samstag, 19.12.', '9:20', 34.2, 28, 'besser'),
  s('giang', 'esp', 2, 'Freitag, 18.12.', '13:10', 52, 19, 'pech', { art: 'pech' }),
  s('giang', 'esp', 2, 'Freitag, 18.12.', '13:18', 38.9, 30, 'schlechter'),
];
// Tut so, als käme alle 100 ms ein Messwert von der Waage: { t, g, f }
function simuliere(ziel, sek, seed, art) {
  const r = wuerfel(seed), a = r() * 6, b = r() * 6, beginn = 5.4 + r() * 1.6, w = [];
  let fluss = ziel / (sek - beginn - 2), g = 0, f = 0, stopp = null;
  for (let i = 0; stopp === null || i / 10 < stopp + 2; i++) {
    const t = i / 10;
    if (stopp === null && g >= ziel - 0.8) stopp = t;
    if (stopp !== null) f *= 0.8;
    else if (t > beginn) f = fluss * (1 - Math.exp(-(t - beginn) / 2)) + 0.07 * Math.sin(t * 1.3 + a) + 0.04 * Math.sin(t * 4.1 + b) + (art === 'pech' ? Math.max(0, Math.min(2, (t - beginn - 3) * 0.6)) : 0);
    g += Math.max(0, f) / 10;
    w.push({ t, g, f: Math.max(0, f) });
  }
  return { w, dauer: stopp, ende: w.at(-1).t };
}
const kurve = (x) => x && (x.kurve ??= simuliere(x.gramm, x.sek, x.id * 3 + 5, x.art));
// Vergleichs-Shot: jüngster gültiger Shot der besten Rezeptversion, älter als x
const vergleich = (p, g, vor, b = vor?.bohne ?? offeneBohne()?.id) => SHOTS.slice(vor ? SHOTS.indexOf(vor) + 1 : 0).find((x) => x.p === p && x.g === g && x.bohne === b && x.v === rezept(p, g, b).beste && x.urteil !== 'pech');
const offen = (p, g) => SHOTS.find((x) => x.p === p && (!g || x.g === g) && x.urteil === 'offen');

// Tipp nach Regeln, vereinfacht aus dem Ticket „Duell“. regler: { staerke, geschmack } von -2 bis 2 oder null
function tippe(r, neu, urteil, regler, milch) {
  const best = version(r, r.beste), davor = version(r, neu.nr - 1) ?? neu, d = { ertrag: neu.ertrag - davor.ertrag, temp: neu.temp - davor.temp };
  let e = 0, t = 0, weil = '';
  const x = regler?.staerke ?? 0, y = regler?.geschmack ?? 0;
  if (urteil === 'besser' && regler && regler.staerke === 0 && regler.geschmack === 0) return null;
  if (urteil === 'besser' && (x || y)) {
    const stark = Math.abs(x) === Math.abs(y) ? milch : Math.abs(x) > Math.abs(y);
    if (stark) { e = x < 0 ? -2 : 2; weil = x < 0 ? (milch ? 'Dann geht er in der Milch nicht mehr unter.' : 'Dann schmeckt er weniger wässrig.') : (milch ? 'Dann lässt er der Milch mehr Platz.' : 'Dann wird er etwas milder.'); }
    else { t = y < 0 ? 1 : -1; weil = y < 0 ? 'Das nimmt ihm die Säure.' : 'Das nimmt ihm das Bittere.'; }
  } else if (urteil === 'besser') { e = d.ertrag; t = d.temp; weil = 'Die Richtung hat gerade gestimmt.'; }
  else if (urteil === 'schlechter' && Math.abs(d.ertrag) > 1 && x * d.ertrag < 0) { e = d.ertrag / 2; weil = 'Richtung gut, nur zu weit. Also ein halber Schritt.'; }
  else { if (d.ertrag) { t = 1; } else { e = -2; } weil = 'Die letzte Änderung hat nichts gebracht, jetzt ist die andere Schraube dran.'; }
  if (best.temp + t > 94) { t = 0; e = -2; }
  return { ertrag: best.ertrag + e, temp: best.temp + t, was: e ? `${Math.abs(e)} g ${e < 0 ? 'weniger' : 'mehr'} in die Tasse` : `1 °C ${t > 0 ? 'heißer' : 'kühler'}`, weil };
}
