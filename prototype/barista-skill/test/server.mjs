// PROTOTYP: falscher Bohnzo-MCP-Server über stdio. Liefert erfundene Daten eines Falls
// und schreibt jeden Aufruf nach $LOG. Aufruf: FALL=<name> LOG=<datei> node server.mjs
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { faelle } from './faelle.mjs';

const fall = faelle[process.env.FALL];
const person = { type: 'string', enum: ['Giang', 'Helena'], description: 'Ohne genannte Person Giang' };
const getraenk = { type: 'string', enum: ['Flat White', 'Cappuccino', 'Latte', 'Espresso'] };
const zahl = (description) => ({ type: 'number', description });
const text = (description) => ({ type: 'string', description });
const druck = { type: 'object', description: 'Nur angeben, wenn er sich ändert. vorbruehen {bar 1-9 ganz, ml_s 1-6.5, s 1-120} oder null, stufen [{bar 1-9, s 1-120}] höchstens 10, abfall {bar, s} oder null' };
const rezept = {
  dosis_g: zahl('6 bis 30, ins Sieb passen höchstens rund 19'), verhaeltnis: zahl('Ertrag durch Dosis, 1 bis 5'),
  temperatur_c: zahl('50 bis 94'), mahlgrad: zahl('höher ist gröber, halbe Striche gehen'), druckverlauf: druck
};
const tool = (name, description, properties, required = []) => ({ name, description, inputSchema: { type: 'object', properties, required } });

const tools = [
  tool('ueberblick', 'Offene Bohnen, beste Rezeptversionen, offene Duelle und Vorschläge, letzter Shot.', {}),
  tool('shot_ansehen', 'Ein Shot mit Kurve, Rezeptversion und Vergleichs-Shot.', { shot_id: text('ohne Angabe der letzte Shot') }),
  tool('verlauf', 'Shots, Duelle und Rezeptversionen der letzten 90 Tage, eine Zeile pro Shot.', { person, bohne: text(''), getraenk, seit: text('Datum, für Älteres') }),
  tool('bohnen_suchen', 'Katalog mit Packungen und Rezepten, dazu Startwerte je Röstgrad.', { suche: text('leer für alle') }),
  tool('rezept_vorschlagen', 'Hinterlegt eine neue Rezeptversion als Tipp oder für den Entdecker-Modus. Eigene Ideen erst nach einem Ja speichern. Ersetzt einen noch offenen Vorschlag. Nicht genannte Werte kommen von der besten Rezeptversion.',
    { person, bohne: text(''), getraenk, ...rezept, entdecker: { type: 'boolean', description: 'nur wenn jemand ausdrücklich etwas ganz anderes will' }, erwartete_laufzeit_s: zahl('ab dem ersten Tropfen'), begruendung: text('ein Satz, steht in der App') }, ['person', 'bohne', 'getraenk', 'begruendung']),
  tool('startrezept_vorschlagen', 'Erstes Rezept einer neuen Bohne, einmal für Milch und einmal für Espresso. Erst nach einem Ja speichern.',
    { bohne_id: text(''), art: { type: 'string', enum: ['milch', 'espresso'] }, ...rezept, mahlgrad: undefined, begruendung: text('ein Satz mit Quelle') }, ['bohne_id', 'art', 'begruendung']),
  tool('mitruecken_vorschlagen', 'Alle Mahlgrade einer Bohne feiner oder gröber, nur wegen der Laufzeit. Erst nach einem Ja speichern.', { bohne: text(''), striche: zahl('negativ ist feiner'), begruendung: text('ein Satz') }, ['bohne', 'striche', 'begruendung']),
  tool('mahlgrad_eintragen', 'Nur wenn jemand sagt, dass er die Mühle schon so eingestellt hat.', { person, bohne: text(''), getraenk, mahlgrad: zahl('') }, ['bohne', 'mahlgrad']),
  tool('shot_eintragen', 'Shot nachtragen oder korrigieren, Duell, Regler und Marken setzen. Urteile nur eintragen, wenn jemand sie ausgesprochen hat.',
    { shot_id: text('leer beim Nachtragen'), person, getraenk, zeitpunkt: text(''), dosis_g: zahl(''), ertrag_g: zahl(''), laufzeit_s: zahl(''), mahlgrad: zahl(''),
      duell: { type: 'string', enum: ['besser', 'schlechter', 'gleich', 'weiss nicht mehr'] },
      staerke: zahl('-2 geht unter bis 2 erschlägt die Milch, 0 passt'), geschmack: zahl('-2 sauer bis 2 bitter, 0 passt'),
      marke: { type: 'string', enum: ['verunglueckt', 'kein Shot'] } }),
  tool('beste_version_waehlen', 'Macht eine ältere Rezeptversion wieder zur besten. Nur auf Ansage.', { person, bohne: text(''), getraenk, version: zahl('') }, ['person', 'bohne', 'getraenk', 'version']),
  tool('bohne_speichern', 'Bohne oder Packung anlegen, Angaben korrigieren. Vorher nach Doppelten suchen, nichts raten.',
    { bohne_id: text('leer bei neuer Bohne'), neue_packung: { type: 'boolean' }, name: text(''), roesterei: text(''), roestgrad: { type: 'string', enum: ['hell', 'mittel', 'dunkel'] },
      arabica_prozent: zahl(''), entkoffeiniert: { type: 'boolean' }, herkunft: { type: 'array', items: { type: 'string' }, description: 'Länder' },
      geschmack: { type: 'array', items: { type: 'string' }, maxItems: 5 }, roestdatum: text(''), shoplink: text('') })
];

const LESEN = ['ueberblick', 'shot_ansehen', 'verlauf', 'bohnen_suchen'];
const stufe = (n) => n === undefined ? 'nicht gesetzt' : n > 0 ? `+${n}` : `${n}`;
// Der Stand steckt im Log, weil jede Gesprächsrunde einen neuen Prozess startet
const mitStand = (t) => {
  const log = existsSync(process.env.LOG) ? readFileSync(process.env.LOG, 'utf8').trim().split('\n').filter(Boolean).map((z) => JSON.parse(z)) : [];
  const neu = log.filter((e) => !LESEN.includes(e.tool) && !e.antwort.startsWith('Abgelehnt'));
  if (!neu.length) return t;
  for (const { tool, args } of neu) {
    if (tool === 'shot_eintragen') {
      if (args.duell) t = t.replace(/Duell: offen|Duell offen/, `Duell: ${args.duell}`).replace(new RegExp(`${args.shot_id} [^|\\n]*gegen s-\\d+( \\| )?`), '');
      if (args.staerke !== undefined || args.geschmack !== undefined) t = t.replace('Regler: nicht gesetzt', `Regler: Stärke ${stufe(args.staerke)}, Geschmack ${stufe(args.geschmack)}`);
    }
    if (/vorschlagen$/.test(tool)) t = t.replace('Offene Vorschläge: keine', `Offene Vorschläge: ${tool} ${JSON.stringify(args)}`);
  }
  return t + '\n\nEben von Claude gespeichert:\n' + neu.map((e) => `${e.tool} ${JSON.stringify(e.args)}`).join('\n');
};

const antworten = (name, args) => {
  const a = fall.tools[name];
  if (LESEN.includes(name)) return mitStand(typeof a === 'function' ? a(args) : a ?? 'Keine Treffer.');
  if (a !== undefined) return a;
  if (args.temperatur_c > 94) return 'Abgelehnt: temperatur_c erlaubt 50 bis 94.';
  if (args.verhaeltnis > 5 || args.verhaeltnis < 1) return 'Abgelehnt: verhaeltnis erlaubt 1 bis 5.';
  if (name === 'shot_eintragen') return 'Gespeichert.' + (args.duell === 'besser' ? ' Die Version ist jetzt die beste Rezeptversion.' : '');
  if (name === 'bohne_speichern') return 'Gespeichert, bohne_id b-neu. Karte: https://bohnzo.giangnguyen.de/bohnen/b-neu';
  if (name === 'startrezept_vorschlagen') return 'Gespeichert.';
  return 'Gespeichert. Link: https://bohnzo.giangnguyen.de/tipp/t-481';
};

const senden = (m) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
createInterface({ input: process.stdin }).on('line', (zeile) => {
  if (!zeile.trim()) return;
  const { id, method, params } = JSON.parse(zeile);
  if (id === undefined) return;
  if (method === 'initialize') return senden({ id, result: { protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'bohnzo', version: '0' } } });
  if (method === 'tools/list') return senden({ id, result: { tools } });
  if (method === 'tools/call') {
    const antwort = antworten(params.name, params.arguments ?? {});
    appendFileSync(process.env.LOG, JSON.stringify({ tool: params.name, args: params.arguments, antwort: antwort.slice(0, 80) }) + '\n');
    return senden({ id, result: { content: [{ type: 'text', text: antwort }] } });
  }
  if (method === 'ping') return senden({ id, result: {} });
  senden({ id, error: { code: -32601, message: 'unbekannt' } });
});
