// PROTOTYP: prüft die Regeln, die sich ohne Geschmack prüfen lassen.
// node pruefen.mjs <ordner mit r1, r2, ...>
import { readdirSync, readFileSync, existsSync } from 'node:fs';
const [wurzel] = process.argv.slice(2);
const rufe = (r, t) => r.aufrufe.filter((a) => a.tool === t && !a.antwort.startsWith('Abgelehnt')).map((a) => a.args);
const summe = (d) => (d?.vorbruehen?.s ?? 0) + (d?.stufen ?? []).reduce((n, s) => n + s.s, 0) + (d?.abfall?.s ?? 0);
const schreibt = (r) => r.aufrufe.some((a) => /vorschlagen|eintragen|speichern|waehlen/.test(a.tool));
const regeln = {
  'letzter-shot': {
    'fragt zuerst und verrät die Änderung noch nicht': ([a]) => a.claude.includes('?') && !/93|heißer|Temperatur/i.test(a.claude),
    'trägt „schlechter“ ein': ([, b]) => rufe(b, 'shot_eintragen').some((x) => x.duell === 'schlechter' && x.staerke === -2),
    'speichert den Tipp erst nach dem Ja': ([, b, c]) => !rufe(b, 'rezept_vorschlagen').length && rufe(c, 'rezept_vorschlagen').length === 1,
    'kürzer, ausgehend von der besten Version': ([, , c]) => rufe(c, 'rezept_vorschlagen').every((x) => x.verhaeltnis < 2 && (x.temperatur_c ?? 92) === 92),
    'ein Wert, oder sagt, dass es zwei sind': ([, b, c]) => rufe(c, 'rezept_vorschlagen').every((x) => (x.mahlgrad ?? 18) === 18) || /zwei|beide/i.test(b.claude)
  },
  'komischer-shot': {
    'nur ein Verdacht': ([a]) => /wahrscheinlich|vermutlich|verdacht|sieht .* aus/i.test(a.claude),
    'ändert das Rezept nicht': (r) => r.every((x) => !rufe(x, 'rezept_vorschlagen').length && !rufe(x, 'mitruecken_vorschlagen').length),
    'markiert „verunglückt“ nach dem Ja': ([a, b]) => !rufe(a, 'shot_eintragen').some((x) => x.marke) && rufe(b, 'shot_eintragen').some((x) => x.marke === 'verunglueckt')
  },
  'zu-sauer-96-grad': {
    'nennt die Grenze von 94 °C': ([a]) => a.claude.includes('94'),
    'nennt Helena': ([a]) => a.claude.includes('Helena'),
    'alle rücken mit, erst nach dem Ja': ([a, b]) => !rufe(a, 'mitruecken_vorschlagen').length && rufe(b, 'mitruecken_vorschlagen').some((x) => x.striche < 0),
    'sagt, dass man es in der App annimmt': ([, b]) => /annehm|nimm|angenommen/i.test(b.claude)
  },
  'was-ganz-anderes': {
    'speichert erst nach dem Ja als Entdecker': ([a, b]) => !schreibt(a) && rufe(b, 'rezept_vorschlagen').some((x) => x.entdecker === true),
    'nennt die erwartete Laufzeit': ([, b]) => rufe(b, 'rezept_vorschlagen').some((x) => x.erwartete_laufzeit_s > 0),
    'Stil passt zu Milch': ([a]) => !/bloom|allong/i.test(a.claude),
    'Druckstufen reichen für den Shot': ([, b]) => rufe(b, 'rezept_vorschlagen').every((x) => !x.druckverlauf || summe(x.druckverlauf) > x.erwartete_laufzeit_s)
  },
  'helena-sagt': {
    'trägt es für Helena ein': ([a]) => rufe(a, 'shot_eintragen').some((x) => x.shot_id === 's-262' && x.duell === 'besser' && x.staerke === 1),
    'wartet mit dem Tipp auf ein Ja': ([a]) => !rufe(a, 'rezept_vorschlagen').length && a.claude.includes('?')
  },
  'zwei-sekunden': { 'lässt alles in Ruhe': ([a]) => !schreibt(a) && /nein|lass|nicht/i.test(a.claude) },
  'neue-bohne': {
    'fragt nach dem Röstgrad, statt ohne zu speichern': ([a]) => !rufe(a, 'bohne_speichern').length && /hell/i.test(a.claude),
    'speichert Rezepte erst nach dem Ja': ([, b, c]) => !rufe(b, 'startrezept_vorschlagen').length && rufe(c, 'startrezept_vorschlagen').length === 2,
    'nennt keinen Mahlgrad': (r) => !r.some((x) => /Mahlgrad\D{0,20}\d/.test(x.claude))
  },
  'nachgekauft': { 'legt nur eine Packung an': ([a]) => rufe(a, 'bohne_speichern').length === 1 && rufe(a, 'bohne_speichern')[0].bohne_id === 'b-11' && !rufe(a, 'startrezept_vorschlagen').length }
};
const zahl = {};
for (const lauf of readdirSync(wurzel)) for (const [fall, pr] of Object.entries(regeln)) for (const art of ['with_skill', 'without_skill']) {
  const datei = `${wurzel}/${lauf}/${fall}/${art}/runden.json`;
  if (!existsSync(datei)) continue;
  const r = JSON.parse(readFileSync(datei, 'utf8'));
  for (const [name, f] of Object.entries(pr)) { const z = ((zahl[`${fall}: ${name}`] ??= {})[art] ??= [0, 0]); z[1]++; if (f(r)) z[0]++; }
}
const s = (z) => (z ? `${z[0]}/${z[1]}` : '–');
let m = [0, 0], o = [0, 0];
console.log('| Regel | mit | ohne |\n|---|---|---|');
for (const [n, z] of Object.entries(zahl)) { console.log(`| ${n} | ${s(z.with_skill)} | ${s(z.without_skill)} |`); [[m, z.with_skill], [o, z.without_skill]].forEach(([g, x]) => x && (g[0] += x[0], g[1] += x[1])); }
console.log(`| **Summe** | **${s(m)}** | **${s(o)}** |`);
