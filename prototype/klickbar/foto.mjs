// Prüfung: node foto.mjs <Pfad zu playwright-core/index.mjs> <Zielordner> [Filter]. Bilder aller Screens in drei Größen.
import { mkdirSync } from 'node:fs';
const { chromium } = await import(process.argv[2]), ziel = process.argv[3], nur = process.argv[4] ?? '';
mkdirSync(ziel, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' }), basis = new URL('index.html', import.meta.url).href;
const G = { tablet: [1280, 800], mac: [1470, 830], handy: [390, 780] }, S = ['Start', 'Rezept ist aktiv', 'Shot, 15 s', 'Shot fertig', 'Duell', 'Duell gewonnen', 'Shot verunglückt', 'Rezept mit Versionen', 'Bohnenkatalog', 'Verlauf', 'Tablet ruht'];
const plan = [];
for (const [g, [width, height]] of Object.entries(G)) for (const s of S) plan.push([`${g}-${s.split(/[ ,]/).pop() === 's' ? 'Shot' : s.replaceAll(' ', '-')}`, width, height, `zu=${encodeURIComponent(s)}&theme=light`]);
for (const a of ['berg', 'tafel']) plan.push([`tablet-Shot-${a}`, 1280, 800, `zu=${encodeURIComponent('Shot, 15 s')}&shot=${a}&theme=light`]);
for (const f of ['himbeer', 'karamell', 'pistazie']) for (const t of ['light', 'dark']) for (const s of ['Start', 'Duell', 'Shot, 15 s', 'Bohnenkatalog', 'Verlauf']) plan.push([`farbe-${f}-${t}-${s.slice(0, 4)}`, 1280, 800, `zu=${encodeURIComponent(s)}&farbe=${f}&theme=${t}&shot=berg`]);
const rest = plan.filter((p) => p[0].match(nur));
const eins = async ([n, width, height, q]) => {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('FEHLER', n, e.message));
  await p.goto(`${basis}?${q}&pause`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(700); await p.screenshot({ path: `${ziel}/${n}.png` });
  const breit = await p.evaluate(() => { const b = document.querySelector('#buehne'); return b.scrollWidth - b.clientWidth; }); if (breit > 1) console.log('zu breit', n, breit);
  await p.close();
};
// Sechs Seiten gleichzeitig
await Promise.all(Array.from({ length: 6 }, async () => { while (rest.length) await eins(rest.shift()); }));
await b.close();
