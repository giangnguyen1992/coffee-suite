// PROTOTYP. Bilder und Film: node foto.mjs <Pfad zu playwright-core/index.js> <Zielordner> [film]
import { rmSync, readdirSync, renameSync } from 'node:fs';
const { chromium } = (await import(process.argv[2])).default;
const ziel = process.argv[3], mitFilm = process.argv[4] === 'film';
const basis = new URL('index.html', import.meta.url).href;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 900, height: 760 }, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('FEHLER', e.message));
p.on('console', (m) => m.type() === 'error' && console.log('KONSOLE', m.text()));
const bilder = [
	['bande', 'ansicht=bande', 1100, 420, ['light', 'dark']],
	['alle', 'ansicht=alle', 1240, 1050, ['light', 'dark']],
	['klein', 'ansicht=klein', 1000, 1500, ['light', 'dark']],
	['vergleich', 'ansicht=vergleich', 900, 1000, ['light']],
	...['bohne', 'tasse', 'mokka', 'croissant', 'tropfen'].map((art) => [art, `ansicht=alle&nur=${art}`, 800, 600, ['light']])
];
for (const [name, query, breite, hoehe, themen] of bilder) for (const thema of themen) {
	await p.setViewportSize({ width: breite, height: hoehe });
	await p.goto(`${basis}?${query}&thema=${thema}`);
	await p.keyboard.press('h');
	await p.waitForTimeout(2100);
	await p.screenshot({ path: `${ziel}/${name}${thema === 'dark' ? '-dunkel' : ''}.png` });
}
await p.close();
if (mitFilm) {
	const k = await b.newContext({ viewport: { width: 1000, height: 440 }, recordVideo: { dir: `${ziel}/film`, size: { width: 1000, height: 440 } } });
	const f = await k.newPage();
	await f.goto(`${basis}?ansicht=bande&film=1`);
	await f.evaluate(() => window.filmSpielen([
		['winken', 'gaehnen', 'dampfablassen', 'kusshand', 'erschrecken'],
		['zucken', 'schaumrichten', 'stampfen', 'pose', 'blubbern']
	]));
	await k.close();
	const [datei] = readdirSync(`${ziel}/film`);
	renameSync(`${ziel}/film/${datei}`, `${ziel}/film.webm`);
	rmSync(`${ziel}/film`, { recursive: true });
}
await b.close();
