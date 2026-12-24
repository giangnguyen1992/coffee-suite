import type { Page } from '@playwright/test';
import { bildabstaende, tippen } from './tipp.ts';

type Stelle = { gemessenAn: string; messen: (page: Page) => Promise<number> };

export type Grenzwert = {
	name: string;
	grenze: { hoechstens: number } | { mindestens: number };
	einheit: 's' | 'Bilder/s';
	stellen: [Stelle, ...Stelle[]];
};

export const DURCHGAENGE = 7;

const GIANG = '.mensch[data-kuerzel="G"]';
const BEGRUESSUNG = { selektor: 'h1', text: 'Hallo, Giang!' };
const AUSWAHL = { selektor: 'dialog[open]', text: 'Such dir eine Figur aus, Giang' };
const FREIE_FIGUR = 'dialog button[aria-pressed="false"]:enabled';
const GEWAEHLTE_FIGUR = { selektor: 'dialog button[aria-pressed="true"] .sieg' };

export const GRENZWERTE: Grenzwert[] = [
	{
		name: 'Start',
		grenze: { hoechstens: 2.5 },
		einheit: 's',
		stellen: [
			{
				gemessenAn: 'Aufruf, bis ein Tipp auf Giangs Figur „Hallo, Giang!“ zeigt',
				async messen(page) {
					const aufruf = Date.now();
					await page.goto('/', { waitUntil: 'commit' });
					const { gezeigt } = await tippen(page, GIANG, BEGRUESSUNG);
					return (gezeigt - aufruf) / 1000;
				}
			}
		]
	},
	{
		name: 'Tipp bis zur ersten sichtbaren Reaktion',
		grenze: { hoechstens: 0.2 },
		einheit: 's',
		stellen: [
			{
				gemessenAn: 'Giangs Figur auf dem Start',
				async messen(page) {
					await page.goto('/', { waitUntil: 'networkidle' });
					return dauer(await tippen(page, GIANG, BEGRUESSUNG));
				}
			},
			{
				gemessenAn: '„Figur ändern“',
				async messen(page) {
					await page.goto('/?person=G', { waitUntil: 'networkidle' });
					return dauer(await tippen(page, GIANG, AUSWAHL));
				}
			},
			{
				gemessenAn: 'eine Figur in der Auswahl',
				async messen(page) {
					await page.goto('/?person=G', { waitUntil: 'networkidle' });
					await tippen(page, GIANG, AUSWAHL);
					return dauer(await tippen(page, FREIE_FIGUR, GEWAEHLTE_FIGUR));
				}
			}
		]
	},
	{
		name: 'Bilder pro Sekunde',
		grenze: { mindestens: 55 },
		einheit: 'Bilder/s',
		stellen: [
			{
				gemessenAn: 'alle Figuren in „Shot läuft“ auf dem Testpult, anstelle des Shots (#64)',
				async messen(page) {
					await page.goto('/testpult', { waitUntil: 'networkidle' });
					await page.getByRole('button', { name: 'Shot läuft' }).click();
					const schau = page.locator('.schau');
					await schau.evaluate((liste) => liste.scrollIntoView({ block: 'center' }));
					await page.waitForTimeout(1000);
					const abstaende = await bildabstaende(page, () => page.waitForTimeout(2000));
					const summe = abstaende.reduce((bisher, abstand) => bisher + abstand, 0);
					return (abstaende.length * 1000) / summe;
				}
			}
		]
	},
	{
		name: 'Ruckler',
		grenze: { hoechstens: 0.2 },
		einheit: 's',
		stellen: [
			{
				gemessenAn: 'Öffnen der Figurenauswahl, anstelle von Karte, Land und Album (#61, #77, #78)',
				async messen(page) {
					await page.goto('/?person=G', { waitUntil: 'networkidle' });
					const abstaende = await bildabstaende(page, async () => {
						await tippen(page, GIANG, AUSWAHL);
						await page.waitForTimeout(500);
					});
					return Math.max(...abstaende) / 1000;
				}
			}
		]
	}
];

function dauer({ getippt, gezeigt }: { getippt: number; gezeigt: number }) {
	return (gezeigt - getippt) / 1000;
}
