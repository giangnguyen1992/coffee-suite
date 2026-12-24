// Prüfung: node klick.mjs <playwright-core> <Zielordner> tablet|handy wege|rest. Die Hälften sind unabhängig und dürfen gleichzeitig laufen. Klickt alle Strecken durch und liest den Tipp-Zähler ab.
const pw = await import(process.argv[2]), ziel = process.argv[3], n = process.argv[4], teil = process.argv[5], basis = new URL('index.html', import.meta.url).href;
const b = await pw.chromium.launch({ channel: 'chrome' }), [width, height] = n === 'handy' ? [390, 780] : [1280, 800];
const p = await b.newPage({ viewport: { width, height } }); p.setDefaultTimeout(6000);
p.on('pageerror', (e) => console.log('FEHLER', e.message));
let i = 0;
const bild = async (t) => { await p.waitForTimeout(700); await p.screenshot({ path: `${ziel}/${n}-${teil}-${String(++i).padStart(2, '0')}-${t}.png` }); const f = await p.evaluate(() => { const q = document.querySelector('#buehne'); return [q.scrollWidth - q.clientWidth, q.scrollHeight - q.clientHeight]; }); if (f[0] > 1 || f[1] > 1) console.log('  Überlauf', t, 'breit', f[0], 'hoch', f[1]); };
const k = (t) => p.click(`#buehne [data-tun="${t}"], dialog[open] [data-tun="${t}"]`), bis = (s) => p.waitForFunction((s) => buehne.dataset.screen === s && !buehne.dataset.status, s), sprung = async (s) => { await p.selectOption('#p-sprung', s); await p.waitForTimeout(450); };
const zaehl = async (t) => console.log(`${t}: ${await p.textContent('#p-tipps')}, sichtbare Knöpfe ${await p.locator('#buehne button:visible').count()}`);
await p.goto(`${basis}?theme=light&tempo=4`); await p.evaluate(() => document.fonts.ready); await bild('start');
if (teil === 'wege') {
// Duell an der Figur
await k('duell:2'); await zaehl('Duell offen'); await bild('duell'); await k('wahl:besser'); await p.waitForTimeout(400); await p.screenshot({ path: `${ziel}/${n}-krone.png` }); await bis('ergebnis'); await zaehl('Ergebnis'); await bild('besser');
await p.locator('[data-regler=staerke]').fill('2'); await bild('besser-zu-stark'); await k('geh:duell'); await p.waitForTimeout(500); await k('wahl:schlechter'); await bis('ergebnis'); await bild('doch-schlechter'); await k('probieren'); await bis('start'); await zaehl('Duell mit einmal Ändern (sonst 3)');
// Kaffee ohne offenes Duell
await p.waitForTimeout(500); await k('person:giang'); await zaehl('Person gewählt'); await bild('getraenke'); await k('getraenk:flat'); await bis('bereit'); await bild('bereit');
await p.click('#leiste [data-tun=p-waage]'); await p.waitForSelector('.fertig-tafel', { timeout: 15000 }); await bild('fertig'); if (n === 'tablet') console.log('Oben nach dem Shot:', await p.textContent('.werte')); await bis('start'); await zaehl('Kaffee, nichts offen'); await bild('start-danach');
// Kaffee mit offenem Duell
await k('person:giang'); await p.waitForTimeout(300); await k('getraenk:flat'); await bis('duell'); await p.waitForTimeout(400); await k('wahl:besser'); await bis('ergebnis'); await p.waitForTimeout(400); await k('probieren'); await bis('bereit'); await zaehl('Kaffee mit offenem Duell'); await k('geh:start');
} else {
// Beide Regler auf „passt so“, Mitte antippen
await sprung('Duell'); await k('wahl:besser'); await bis('ergebnis'); await p.waitForTimeout(500); for (const r of ['staerke', 'geschmack']) await p.click(`[data-regler=${r}]`); console.log('Beide passt so →', await p.textContent('.zettel b'));
await sprung('Duell'); await k('vergessen'); await bis('start'); await bild('vergessen');
await sprung('Duell'); await k('pech'); await bis('start'); console.log('Verunglückt →', await p.textContent('.fuss p'));
// Bohne wechseln, Figur ändern, Übernehmen
await k('bohnenwahl'); await k('oeffne:kiruna'); await k('tausch:kiruna'); await zaehl('Bohne wechseln'); await bis('zeugnis'); await k('zspaeter'); await bis('start'); await p.waitForTimeout(500);
await k('person:helena'); await p.waitForTimeout(400); await k('rezepte:helena'); await bis('rezept'); await p.waitForTimeout(400); await k('figur'); await k('nimm:mokka'); await zaehl('Figur ändern'); await bild('rezept'); await k('geh:start'); await p.waitForTimeout(400);
await k('geh:verlauf'); await p.waitForTimeout(400); if (n === 'handy') { await k('verlauf:1'); } await bild('verlauf');
}
await b.close();
