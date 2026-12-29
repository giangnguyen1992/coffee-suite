// PROTOTYP. Bilder und Film: node foto.mjs <Pfad zu playwright-core/index.js> <Zielordner> [film]
import { rmSync, readdirSync, renameSync } from 'node:fs';
const { chromium } = (await import(process.argv[2])).default;
const ziel = process.argv[3], mitFilm = process.argv[4] === 'film';
const basis = new URL('index.html', import.meta.url).href;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 900, height: 760 }, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('FEHLER', e.message));
p.on('console', (m) => m.type() === 'error' && console.log('KONSOLE', m.text()));
for (const [ansicht, hoehe] of [['alle', 760], ['vergleich', 1000], ['klein', 1180]]) for (const thema of ['light', 'dark']) {
	await p.setViewportSize({ width: 900, height: hoehe });
	await p.goto(`${basis}?ansicht=${ansicht}&thema=${thema}`);
	await p.keyboard.press('h');
	await p.waitForTimeout(1300);
	await p.screenshot({ path: `${ziel}/${ansicht}${thema === 'dark' ? '-dunkel' : ''}.png` });
}
await p.close();
if (mitFilm) {
	const k = await b.newContext({ viewport: { width: 480, height: 600 }, recordVideo: { dir: `${ziel}/film`, size: { width: 480, height: 600 } } });
	const f = await k.newPage();
	await f.goto(`${basis}?film=1`);
	await f.evaluate(() => window.filmSpielen());
	await k.close();
	const [datei] = readdirSync(`${ziel}/film`);
	renameSync(`${ziel}/film/${datei}`, `${ziel}/film.webm`);
	rmSync(`${ziel}/film`, { recursive: true });
}
await b.close();
