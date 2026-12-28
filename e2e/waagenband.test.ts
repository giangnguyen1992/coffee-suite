import { expect, test, type Page } from '@playwright/test';
import {
	beispielstandLaden,
	geraetFreischalten,
	milchgetraenkFuerGiangAntippen,
	neuePackungLaden
} from './geraete';

const HANDYS = [
	{ width: 390, height: 844 },
	{ width: 360, height: 640 }
];

const FAELLE = [
	{
		fall: 'mit Vorschlag, Tipp und Waage',
		vorbereiten: mitWaage,
		knoepfe: ['15,5 eingestellt', 'Passt so', 'Probieren', 'Tara', 'Shot fertig']
	},
	{
		fall: 'mit Vorschlag und Tipp ohne Waage',
		vorbereiten: claudeWarDa,
		knoepfe: ['15,5 eingestellt', 'Passt so', 'Probieren', 'Shot fertig']
	},
	{
		fall: 'ohne eingetragenen Mahlgrad',
		vorbereiten: kirunaAnbrechen,
		knoepfe: ['Eingestellt', 'Andere Zahl']
	}
];

for (const { fall, vorbereiten, knoepfe } of FAELLE) {
	test(`am Handy verdeckt das Band der Waage nichts, ${fall}`, async ({ browser }) => {
		const page = await geraetFreischalten(browser);
		await vorbereiten(page);
		await milchgetraenkFuerGiangAntippen(page);
		for (const name of knoepfe) {
			await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
		}

		for (const handy of HANDYS) {
			await page.setViewportSize(handy);
			await page.evaluate(() => scrollTo(0, 0));
			await expect
				.poll(() => page.evaluate(verdecktes), `${handy.width} × ${handy.height} px`)
				.toEqual([]);

			const shotFertig = page.getByRole('button', { name: 'Shot fertig' });
			if (!knoepfe.includes('Shot fertig')) {
				await expect(shotFertig).toBeHidden();
				continue;
			}
			await shotFertig.click();
			const eingabe = page.getByRole('dialog', { name: 'Wie viel ist drin?' });
			await expect(eingabe).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(eingabe).toBeHidden();
		}
	});
}

async function mitWaage(page: Page): Promise<void> {
	await beispielstandLaden(page, 'Claude war da');
	await page.getByLabel('Kurve').selectOption('ein-gramm-dann-30-s-pause');
	await page.getByRole('button', { name: 'Abspielen' }).click();
	await expect(page.getByText('Verbunden', { exact: true })).toBeVisible();
	await page.getByRole('link', { name: 'Zum Start' }).click();
}

async function claudeWarDa(page: Page): Promise<void> {
	await beispielstandLaden(page, 'Claude war da');
	await page.goto('/', { waitUntil: 'networkidle' });
}

async function kirunaAnbrechen(page: Page): Promise<void> {
	await neuePackungLaden(page);
	await page.goto('/', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Nordlicht' }).click();
	await page.getByRole('button', { name: 'Kiruna' }).click();
	await page.getByRole('button', { name: 'Ja, leer' }).click();
	await expect(page.getByRole('button', { name: 'Kiruna' })).toBeVisible();
}

function verdecktes(): string[] {
	const inhalt = document.querySelector('.grund');
	const band = document.querySelector('.buehne > .band')?.getBoundingClientRect();
	if (!inhalt || !band) return ['Die Bühne fehlt'];
	const gefunden: string[] = [];
	const mitBandVergleichen = (name: string, { top, bottom, height }: DOMRect) => {
		if (height && bottom > band.top && top < band.bottom) gefunden.push(name);
	};
	const texte = document.createTreeWalker(inhalt, NodeFilter.SHOW_TEXT);
	while (texte.nextNode()) {
		const stelle = document.createRange();
		stelle.selectNode(texte.currentNode);
		const text = texte.currentNode.textContent?.trim();
		mitBandVergleichen(`Text ${text}`, stelle.getBoundingClientRect());
	}
	for (const knopf of document.querySelectorAll('main :is(a, button)')) {
		const name = `Knopf ${knopf.ariaLabel ?? knopf.textContent?.trim()}`;
		const rechteck = knopf.getBoundingClientRect();
		if (inhalt.contains(knopf)) mitBandVergleichen(name, rechteck);
		const [x, y] = [rechteck.x + rechteck.width / 2, rechteck.y + rechteck.height / 2];
		const istSichtbar = knopf.checkVisibility() && y >= 0 && y < innerHeight;
		if (istSichtbar && document.elementFromPoint(x, y) !== knopf)
			gefunden.push(`${name} liegt unter etwas`);
	}
	return gefunden;
}
