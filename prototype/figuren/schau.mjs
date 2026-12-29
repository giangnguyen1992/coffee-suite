// PROTOTYP. Ein Bild einer Ansicht: node schau.mjs <playwright-core/index.js> <Ziel.png> "<query>" [breite] [hoehe] [warten]
const { chromium } = (await import(process.argv[2])).default;
const [, , , ziel, query, breite = 1200, hoehe = 900, warten = 1300] = process.argv;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: +breite, height: +hoehe }, deviceScaleFactor: 1.5 });
p.on('pageerror', (e) => console.log('FEHLER', e.message));
p.on('console', (m) => m.type() === 'error' && console.log('KONSOLE', m.text()));
await p.goto(`${new URL('index.html', import.meta.url).href}?${query}`);
await p.keyboard.press('h');
await p.waitForTimeout(+warten);
await p.screenshot({ path: ziel });
await b.close();
