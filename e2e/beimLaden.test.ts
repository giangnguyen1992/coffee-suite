import { expect, test, type Page, type Route } from '@playwright/test';
import { beispielstandLaden, geraetFreischalten, neuePackungLaden, zurueckkehren } from './geraete';

const SEITEN = [
	{ name: 'Start', von: '/verlauf', titel: 'Bohnzo', abfrage: 'stand' },
	{ name: 'Bohnen', von: '/', titel: 'Bohnen · Bohnzo', abfrage: 'suchen' },
	{ name: 'Album', von: '/bohnen', titel: 'Album · Bohnzo', abfrage: 'album' },
	{ name: 'Weltkarte', von: '/bohnen', titel: 'Weltkarte · Bohnzo', abfrage: 'weltkarte' },
	{ name: 'Verlauf', von: '/', titel: 'Verlauf · Bohnzo', abfrage: 'verlaufsliste' }
];

test('kommt jemand beim Laden zurück, erscheint die Seite ohne Fehler und mit frischem Stand', async ({
	browser
}) => {
	const page = await geraetFreischalten(browser);
	const anderesGeraet = await geraetFreischalten(browser);
	await beispielstandLaden(page, 'Leer');
	const fehler = fehlerSammeln(page);

	for (const { name, von, titel, abfrage } of SEITEN) {
		await test.step(name, async () => {
			await page.goto(von, { waitUntil: 'networkidle' });
			const antwort = await antwortZurueckhalten(page, abfrage);
			await page.getByRole('link', { name, exact: true }).click();
			await antwort.gelesen;
			await neuePackungLaden(anderesGeraet);
			await zurueckkehren(page);
			const nochmal = page.waitForRequest(adresseVon(abfrage), { timeout: 5000 });
			antwort.durchlassen();

			await expect(page).toHaveTitle(titel);
			await nochmal;
			if (name === 'Start') {
				await expect(page.getByRole('link', { name: 'Giang', exact: true })).toBeVisible();
			}
			expect(fehler).toEqual([]);
		});
	}
});

test('Escape und ein neuer Anker beim Laden der Weltkarte lösen keinen Fehler aus', async ({
	browser
}) => {
	const page = await geraetFreischalten(browser);
	await neuePackungLaden(page);
	await page.goto('/bohnen', { waitUntil: 'networkidle' });
	const fehler = fehlerSammeln(page);

	const antwort = await antwortZurueckhalten(page, 'weltkarte');
	await page.getByRole('button', { name: 'Nordlicht' }).click();
	await page.getByRole('link', { name: 'Brasilien' }).click();
	await antwort.gelesen;
	await page.keyboard.press('Escape');
	await page.evaluate(() => window.dispatchEvent(new HashChangeEvent('hashchange')));
	antwort.durchlassen();

	const landtafel = page.getByRole('complementary', { name: 'Brasilien' });
	await expect(landtafel).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(landtafel).toBeHidden();
	expect(fehler).toEqual([]);
});

test('wechselt jemand auf dem Weg zum Start den Tab, bleibt der Verlauf der gewählten Person stehen', async ({
	browser
}) => {
	const page = await geraetFreischalten(browser);
	const anderesGeraet = await geraetFreischalten(browser);
	await neuePackungLaden(page);
	await page.goto('/verlauf', { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: 'Helena', exact: true }).click();
	await expect(page.getByText('Von Helena steht hier kein Shot.')).toBeVisible();
	const fehler = fehlerSammeln(page);

	const start = await antwortZurueckhalten(page, 'stand');
	await page.getByRole('link', { name: 'Start', exact: true }).click();
	await start.gelesen;
	await beispielstandLaden(anderesGeraet, 'Alltag');
	const neueListe = page.waitForResponse(adresseVon('verlaufsliste'));
	await zurueckkehren(page);
	await neueListe;

	await expect(page.getByRole('link', { name: /, Helena/ }).first()).toBeVisible();
	await expect(page.getByRole('link', { name: /, Giang/ })).toHaveCount(0);
	const wahl = page.getByRole('navigation', { name: 'Shots von' });
	await expect(wahl.getByRole('link')).toHaveText(['Alle', 'Giang', 'Helena', 'Von Claude']);
	await expect(wahl.locator('[aria-current]')).toHaveText('Helena');

	start.durchlassen();
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
	expect(fehler).toEqual([]);
});

function fehlerSammeln(page: Page): string[] {
	const fehler: string[] = [];
	page.on('pageerror', ({ message }) => fehler.push(message));
	page.on('request', (anfrage) => {
		if (adresseVon('browserfehler').test(anfrage.url())) fehler.push(anfrage.postData() ?? '');
	});
	return fehler;
}

function adresseVon(abfrage: string): RegExp {
	return new RegExp(`/_app/remote/\\w+/${abfrage}\\b`);
}

async function antwortZurueckhalten(page: Page, abfrage: string) {
	const gelesen = Promise.withResolvers<void>();
	const durchgelassen = Promise.withResolvers<void>();
	const zurueckhalten = async (route: Route) => {
		const response = await route.fetch();
		gelesen.resolve();
		await durchgelassen.promise;
		await route.fulfill({ response });
	};
	await page.route(adresseVon(abfrage), zurueckhalten, { times: 1 });
	return { gelesen: gelesen.promise, durchlassen: durchgelassen.resolve };
}
