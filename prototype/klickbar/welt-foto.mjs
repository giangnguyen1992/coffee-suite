// Prüfung: node welt-foto.mjs <playwright-core/index.mjs> <Zielordner> [Filter]. Alle drei Weltkarten, Tablet und Handy, hell und dunkel.
import { mkdirSync } from 'node:fs';
const { chromium } = await import(process.argv[2]), ziel = process.argv[3], nur = process.argv[4] ?? '';
mkdirSync(ziel, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' }), basis = new URL('index.html', import.meta.url).href, plan = [];
for (const [g, vp] of Object.entries({ tablet: [1280, 800], handy: [390, 780] })) for (const w of ['reise', 'globus', 'album']) for (const t of ['light', 'dark']) for (const [n, s] of Object.entries({ welt: 'Weltkarte', mehrere: 'Welt: mehrere Bohnen', mischung: 'Welt: Mischung', leer: 'Welt: noch keine Bohne', treibgut: 'Welt: ohne Herkunft' })) if (t === 'light' || n === 'welt' || n === 'mischung') plan.push([`${g}-${w}-${n}-${t}`, vp, `zu=${encodeURIComponent(s)}&welt=${w}&theme=${t}`]);
const rest = plan.filter((p) => p[0].match(nur));
await Promise.all(Array.from({ length: 5 }, async () => { while (rest.length) { const [n, [width, height], q] = rest.shift(), p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', (e) => console.log('FEHLER', n, e.message)); await p.goto(`${basis}?${q}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(2600); await p.screenshot({ path: `${ziel}/${n}.png` }); await p.close(); } }));
await b.close();
