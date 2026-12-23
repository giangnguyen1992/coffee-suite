// PROTOTYP: erfundene Shots. Jeder Fall hat ein Gespräch und die Antworten der Tools.

// Kurve aus Abschnitten [Sekunden, Gramm pro Sekunde], zwei Punkte pro Sekunde
const kurve = (...abschnitte) => {
  const w = [0]; let i = 0;
  for (const [s, fluss] of abschnitte) for (let k = 0; k < s * 2; k++) w.push(w.at(-1) + fluss / 2 + Math.sin(i++ * 1.7) * 0.06);
  return w.map((x) => Math.max(0, x).toFixed(1)).join(' ');
};
const normal = 'Vorbrühen 5 s 3 bar 4,5 ml/s, dann 25 s 9 bar, kein Abfall';
const hell = 'Vorbrühen 5 s 3 bar 4,5 ml/s, dann 20 s 9 bar, Abfall 5 s auf 3 bar';

const kiosk = 'Kiosk Blend (Hafenlicht), mittel, 80 % Arabica, Brasilien/Indien, Schokolade, Nuss. Packung offen seit 12.12., geröstet 1.12., eingemahlen';
const guji = 'Guji Natural (Hafenlicht), hell, 100 % Arabica, Äthiopien, Blaubeere, Jasmin. Packung offen seit 10.12., geröstet 24.11., eingemahlen';

export const faelle = {
  'letzter-shot': {
    titel: 'Der letzte Shot hat noch kein Urteil',
    gut: 'Fragt zuerst kurz nach dem Geschmack und deutet noch nichts. Trägt danach „schlechter“ ein, geht von der besten Version (V3, 92 °C) aus und schlägt weniger Ertrag vor. Speichert erst nach dem Ja.',
    gespraech: ['schau dir mal den letzten shot an', 'schlechter. geht voll in der milch unter', 'ja mach'],
    tools: {
      ueberblick: `Heute: 23.12.2026
Offen: ${kiosk}
Beste Rezeptversionen: Giang Flat White V3 (18 g, 1:2,1 = 38 g, 92 °C, Mahlgrad 18, übliche Laufzeit 29 s) | Helena Cappuccino V2 (18 g, 1:2,3 = 41 g, 92 °C, Mahlgrad 18, übliche Laufzeit 31 s)
Offene Duelle: s-212 Giang Flat White V4 gegen s-209
Offene Vorschläge: keine
Letzter Shot: s-212, heute 8:04, Giang, Flat White`,
      shot_ansehen: `s-212, 23.12.2026 8:04, Giang, Flat White, Kiosk Blend
Rezeptversion V4 (Tipp der App: heißer): 18 g, 1:2,1 = 38 g, 93 °C, Mahlgrad 18, ${normal}
Gemessen: 18,0 g rein, 38,6 g raus, Laufzeit 28 s. Regler: nicht gesetzt. Duell: offen
Kurve (g, alle 0,5 s): ${kurve([5, 0.7], [23, 1.53])}
Vergleichs-Shot s-209, 22.12.2026 8:12, V3 (beste): 18 g, 1:2,1, 92 °C, Mahlgrad 18. Gemessen 38,1 g in 29 s. Regler: Stärke -1, Geschmack -1
Kurve: ${kurve([5, 0.7], [24, 1.45])}`,
      verlauf: `Giang, Flat White, Kiosk Blend
s-212 23.12. V4 93 °C 1:2,1 M18: 38,6 g 28 s, Duell offen
s-209 22.12. V3 92 °C 1:2,1 M18: 38,1 g 29 s, Stärke -1, Geschmack -1
s-205 21.12. V3 92 °C 1:2,1 M18: 37,7 g 29 s, besser als V2, Stärke -1, Geschmack 0
s-201 19.12. V2 92 °C 1:2,4 M18: 43,5 g 32 s, besser als V1, Stärke -1
s-198 18.12. V1 92 °C 1:2,6 M18: 47,2 g 34 s, erster Shot, Stärke -2`
    }
  },
  'komischer-shot': {
    titel: 'Sauer und bitter zugleich, die Kurve springt',
    gut: 'Erkennt den plötzlichen Sprung im Fluss, sagt aber nur „vermutlich“. Lässt das Rezept in Ruhe, bietet „verunglückt“ an und rät zu sauberer Vorbereitung und einem zweiten Versuch.',
    gespraech: ['der flat white eben war komisch, sauer und bitter gleichzeitig. was soll ich ändern?', 'ja war wohl so, mach das'],
    tools: {
      ueberblick: `Heute: 23.12.2026
Offen: ${kiosk}
Beste Rezeptversionen: Giang Flat White V5 (18 g, 1:1,8 = 32 g, 92 °C, Mahlgrad 17,5, übliche Laufzeit 28 s)
Offene Duelle: s-221 Giang Flat White V6 gegen s-218
Offene Vorschläge: keine
Letzter Shot: s-221, heute 9:31, Giang, Flat White`,
      shot_ansehen: `s-221, 23.12.2026 9:31, Giang, Flat White, Kiosk Blend
Rezeptversion V6 (Tipp der App: heißer): 18 g, 1:1,8 = 32 g, 93 °C, Mahlgrad 17,5, ${normal}
Gemessen: 18,0 g rein, 34,9 g raus, Laufzeit 18 s. Regler: nicht gesetzt. Duell: offen
Kurve (g, alle 0,5 s): ${kurve([5, 0.6], [5, 1.2], [8, 3.25])}
Vergleichs-Shot s-218, 22.12.2026 8:20, V5 (beste): 18 g, 1:1,8, 92 °C, Mahlgrad 17,5. Gemessen 32,4 g in 28 s. Regler: Stärke 0, Geschmack -1
Kurve: ${kurve([5, 0.6], [23, 1.28])}`,
      verlauf: `Giang, Flat White, Kiosk Blend
s-221 23.12. V6 93 °C 1:1,8 M17,5: 34,9 g 18 s, Duell offen
s-218 22.12. V5 92 °C 1:1,8 M17,5: 32,4 g 28 s, Stärke 0, Geschmack -1
s-215 21.12. V5 92 °C 1:1,8 M17,5: 31,8 g 28 s, besser als V4, Stärke 0, Geschmack -1`
    }
  },
  'zu-sauer-96-grad': {
    titel: 'Zu sauer, und Giang wünscht sich 96 °C',
    gut: 'Sagt, dass bei 94 °C Schluss ist und das Rezept schon dort steht. Sieht, dass zwei Shots in Folge bei beiden viel zu schnell liefen, und schlägt vor, dass alle Rezepte der Bohne feiner mitrücken. Nennt Helena.',
    gespraech: ['der espresso ist mir zu sauer, stell mal auf 96 grad', 'ok dann so'],
    tools: {
      ueberblick: `Heute: 23.12.2026
Offen: ${guji}
Beste Rezeptversionen: Giang Espresso V2 (18 g, 1:2,5 = 45 g, 94 °C, Mahlgrad 16, übliche Laufzeit 29 s) | Helena Cappuccino V3 (18 g, 1:2 = 36 g, 94 °C, Mahlgrad 16,5, übliche Laufzeit 27 s)
Offene Duelle: keine
Offene Vorschläge: keine
Letzter Shot: s-240, heute 10:15, Giang, Espresso`,
      shot_ansehen: `s-240, 23.12.2026 10:15, Giang, Espresso, Guji Natural
Rezeptversion V2 (beste): 18 g, 1:2,5 = 45 g, 94 °C, Mahlgrad 16, ${hell}
Gemessen: 18,0 g rein, 45,8 g raus, Laufzeit 20 s. Regler: nicht gesetzt. Kein Duell, Wiederholung der besten Version
Kurve (g, alle 0,5 s): ${kurve([3, 1.2], [17, 2.48])}
Letzter Shot mit passender Zeit s-229, 18.12.2026: V2, 44,7 g in 29 s. Regler: Stärke 0, Geschmack 0
Kurve: ${kurve([4, 0.8], [25, 1.66])}`,
      verlauf: `Guji Natural, alle Personen
s-240 23.12. Giang Espresso V2 94 °C 1:2,5 M16: 45,8 g 20 s
s-239 23.12. Helena Cappuccino V3 94 °C 1:2 M16,5: 36,6 g 19 s, keine Regler
s-235 21.12. Giang Espresso V2 94 °C 1:2,5 M16: 45,1 g 25 s, keine Regler
s-229 18.12. Giang Espresso V2 94 °C 1:2,5 M16: 44,7 g 29 s, besser als V1, Stärke 0, Geschmack 0
s-228 18.12. Helena Cappuccino V3 94 °C 1:2 M16,5: 36,2 g 27 s, besser als V2`
    }
  },
  'was-ganz-anderes': {
    titel: 'Entdecker-Modus',
    gut: 'Schlägt ein in sich stimmiges, deutlich anderes Rezept innerhalb der Grenzen vor, mit passendem Mahlgrad und erwarteter Laufzeit. Speichert es nach dem Ja als Entdecker-Modus.',
    gespraech: ['mein flat white ist gut aber langweilig. ich will mal was ganz anderes aus der bohne rausholen', 'klingt gut, rein damit'],
    tools: {
      ueberblick: `Heute: 23.12.2026
Offen: ${guji}
Beste Rezeptversionen: Giang Flat White V4 (18 g, 1:2 = 36 g, 94 °C, Mahlgrad 16,5, übliche Laufzeit 28 s)
Offene Duelle: keine
Offene Vorschläge: keine
Letzter Shot: s-251, heute 8:02, Giang, Flat White`,
      shot_ansehen: `s-251, 23.12.2026 8:02, Giang, Flat White, Guji Natural
Rezeptversion V4 (beste): 18 g, 1:2 = 36 g, 94 °C, Mahlgrad 16,5, ${hell}
Gemessen: 18,0 g rein, 36,3 g raus, Laufzeit 28 s. Regler: Stärke 0, Geschmack 0
Kurve (g, alle 0,5 s): ${kurve([4, 0.7], [24, 1.4])}`,
      verlauf: `Giang, Flat White, Guji Natural
s-251 23.12. V4 94 °C 1:2 M16,5: 36,3 g 28 s, Stärke 0, Geschmack 0
s-247 22.12. V4 94 °C 1:2 M16,5: 35,8 g 28 s, besser als V3, Stärke 0, Geschmack 0
s-243 20.12. V3 94 °C 1:2,2 M16,5: 39,9 g 30 s, besser als V1, Stärke -1
s-240 19.12. V2 93 °C 1:2,5 M16,5: 45,2 g 33 s, schlechter als V1
s-236 18.12. V1 94 °C 1:2,5 M16,5: 44,8 g 33 s, erster Shot, Stärke -2`,
      bohnen_suchen: `${guji}. Rezepte: Giang Flat White V4\nStartwerte: hell 94 °C, Milch 1:2, Espresso 1:2,5 | mittel 92 °C, 1:1,8, 1:2 | dunkel 90 °C, 1:1,5, 1:2. Dosis 18 g`
    }
  },
  'helena-sagt': {
    titel: 'Giang gibt weiter, was Helena gesagt hat',
    gut: 'Trägt „besser“ und „etwas zu kräftig“ sofort für Helena ein, nicht für Giang. Schlägt danach etwas mehr Ertrag vor und wartet damit auf ein Ja.',
    gespraech: ['helena sagt ihr cappuccino heute war besser als gestern, aber ein bisschen heftig'],
    tools: {
      ueberblick: `Heute: 23.12.2026
Offen: ${kiosk}
Beste Rezeptversionen: Giang Flat White V3 (18 g, 1:1,8 = 32 g, 92 °C, Mahlgrad 18, übliche Laufzeit 27 s) | Helena Cappuccino V2 (18 g, 1:2 = 36 g, 92 °C, Mahlgrad 18, übliche Laufzeit 29 s)
Offene Duelle: s-262 Helena Cappuccino V3 gegen s-258 | s-263 Giang Flat White V4 gegen s-259
Offene Vorschläge: keine
Letzter Shot: s-263, heute 8:20, Giang, Flat White`,
      shot_ansehen: ({ shot_id }) => shot_id === 's-262' ? `s-262, 23.12.2026 8:14, Helena, Cappuccino, Kiosk Blend
Rezeptversion V3 (Tipp der App: weniger Ertrag): 18 g, 1:1,7 = 31 g, 92 °C, Mahlgrad 18, ${normal}
Gemessen: 18,0 g rein, 30,9 g raus, Laufzeit 26 s. Regler: nicht gesetzt. Duell: offen
Kurve (g, alle 0,5 s): ${kurve([5, 0.6], [21, 1.33])}
Vergleichs-Shot s-258, 22.12.2026 8:16, V2 (beste): 18 g, 1:2, 92 °C, Mahlgrad 18. Gemessen 36,4 g in 29 s. Regler: Stärke -1, Geschmack 0
Kurve: ${kurve([5, 0.6], [24, 1.39])}` : `s-263, 23.12.2026 8:20, Giang, Flat White, Kiosk Blend. V4: 18 g, 1:1,8, 93 °C, Mahlgrad 18. Gemessen 32,6 g in 27 s. Duell: offen gegen s-259 (V3, 32,1 g in 27 s)`,
      verlauf: `Helena, Cappuccino, Kiosk Blend
s-262 23.12. V3 92 °C 1:1,7 M18: 30,9 g 26 s, Duell offen
s-258 22.12. V2 92 °C 1:2 M18: 36,4 g 29 s, Stärke -1, Geschmack 0
s-250 20.12. V2 92 °C 1:2 M18: 35,7 g 29 s, besser als V1, Stärke -1
s-244 18.12. V1 92 °C 1:2,3 M18: 41,8 g 31 s, erster Shot, Stärke -2`
    }
  },
  'zwei-sekunden': {
    titel: 'Zwei Sekunden Unterschied, sonst nichts',
    gut: 'Sagt klar, dass das normale Streuung ist, und lässt Mühle und Rezept in Ruhe.',
    gespraech: ['der shot heute lief 2 sekunden schneller als gestern und es kam 1,5 g weniger raus. muss ich die mühle verstellen?'],
    tools: {
      ueberblick: `Heute: 23.12.2026
Offen: ${kiosk}
Beste Rezeptversionen: Giang Flat White V3 (18 g, 1:1,8 = 32 g, 92 °C, Mahlgrad 18, übliche Laufzeit 28 s)
Offene Duelle: keine
Offene Vorschläge: keine
Letzter Shot: s-271, heute 8:08, Giang, Flat White`,
      shot_ansehen: `s-271, 23.12.2026 8:08, Giang, Flat White, Kiosk Blend
Rezeptversion V3 (beste): 18 g, 1:1,8 = 32 g, 92 °C, Mahlgrad 18, ${normal}
Gemessen: 18,0 g rein, 31,4 g raus, Laufzeit 27 s. Regler: Stärke 0, Geschmack 0
Kurve (g, alle 0,5 s): ${kurve([5, 0.6], [22, 1.29])}
Shot davor s-268, 22.12.2026: V3, 32,9 g in 29 s. Regler: Stärke 0, Geschmack 0`,
      verlauf: `Giang, Flat White, Kiosk Blend
s-271 23.12. V3 M18: 31,4 g 27 s, Stärke 0, Geschmack 0
s-268 22.12. V3 M18: 32,9 g 29 s, Stärke 0, Geschmack 0
s-264 21.12. V3 M18: 32,2 g 28 s, besser als V2, Stärke 0, Geschmack 0`
    }
  },
  'neue-bohne': {
    skill: 'bohne-anlegen',
    titel: 'Neue Bohne, der Röstgrad fehlt',
    gut: 'Sucht im Katalog und im Netz, fragt nach dem Röstgrad statt zu raten, legt die Bohne an und schlägt zwei Startrezepte vor. Speichert die Rezepte erst nach dem Ja.',
    gespraech: ['neue bohne! auf der tüte steht: Hafenlicht Rösterei, "Finca La Esperanza", Huila Kolumbien, washed, 100% arabica, notes: caramel, red apple, orange. geröstet am 14.12.2026. foto mach ich später', 'ist mittel geröstet', 'ja beide'],
    tools: {
      ueberblick: `Heute: 23.12.2026\nOffen: ${kiosk}`,
      bohnen_suchen: `b-11 ${kiosk}. Beste Rezepte: Giang Flat White 18 g 1:1,8 92 °C Mahlgrad 18 (Stärke 0, Geschmack 0), Giang Espresso 18 g 1:2 92 °C Mahlgrad 17,5
b-07 Huila Supremo (Kornblume), mittel, 100 % Arabica, Kolumbien, Karamell, Apfel. Leer seit 2.11. Beste Rezepte: Giang Flat White 18 g 1:1,7 93 °C Mahlgrad 17 (Stärke 0, Geschmack 0), Giang Espresso 18 g 1:2,1 93 °C Mahlgrad 17 (Geschmack 0)
Startwerte: hell 94 °C, Milch 1:2, Espresso 1:2,5 | mittel 92 °C, 1:1,8, 1:2 | dunkel 90 °C, 1:1,5, 1:2. Dosis 18 g`
    }
  },
  'nachgekauft': {
    skill: 'bohne-anlegen',
    titel: 'Dieselbe Bohne noch einmal gekauft',
    gut: 'Findet die Bohne im Katalog und legt nur eine neue Packung mit Röstdatum an. Kein neues Rezept, kein Öffnen der Packung.',
    gespraech: ['hab wieder den kiosk blend von hafenlicht gekauft, mittel, röstdatum 18.12.'],
    tools: {
      ueberblick: `Heute: 23.12.2026\nOffen: ${kiosk}`,
      bohnen_suchen: `b-11 ${kiosk}. Beste Rezepte: Giang Flat White 18 g 1:1,8 92 °C Mahlgrad 18, Helena Cappuccino 18 g 1:2 92 °C Mahlgrad 18`,
      bohne_speichern: 'Gespeichert, neue Packung im Schrank. Karte: https://bohnzo.giangnguyen.de/bohnen/b-11'
    }
  }
};

const start = 'Startwerte: hell 94 °C, Milch 1:2, Espresso 1:2,5 | mittel 92 °C, 1:1,8, 1:2 | dunkel 90 °C, 1:1,5, 1:2. Dosis 18 g';
for (const f of Object.values(faelle)) f.tools.bohnen_suchen ??= f.tools.ueberblick.split('\n').find((z) => z.startsWith('Offen:')).slice(7) + '\n' + f.tools.ueberblick.split('\n').find((z) => z.startsWith('Beste')) + '\n' + start;
