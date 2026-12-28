import { expect, test, type Page } from '@playwright/test';
import {
	adresseVon,
	AKTIV,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	milchgetraenkFuerGiangAntippen,
	neuePackungLaden,
	zurueckkehren
} from './geraete';

test('lehnt der Server den Shot an der Tafel ab, zeigt kein Gerät mehr „Shot läuft“', async ({
	browser
}) => {
	test.setTimeout(120_000);
	const kueche = await geraetFreischalten(browser);
	const handy = await geraetFreischalten(browser);
	await neuePackungLaden(kueche);
	await giangsMilchgetraenkAntippen(kueche);
	await handy.goto('/', { waitUntil: 'networkidle' });
	await kueche.route(adresseVon('shotFertig'), (route) =>
		route.continue({ postData: JSON.stringify({ payload: '', refreshes: [] }) })
	);
	await kurveAbspielen(kueche);
	await kueche.getByRole('link', { name: 'Zum Start' }).click();

	const tafel = kueche.getByRole('dialog');
	await expect(tafel).toContainText('Ziel 32,4 g', { timeout: 40_000 });
	await zurueckkehren(handy);
	await expect(handy.getByText('Shot läuft')).toBeVisible();

	await expect(tafel).toContainText('wird nachgereicht', { timeout: 45_000 });
	await zurueckkehren(handy);
	await expect(handy.getByText('Shot läuft')).toBeHidden();
	await expect(tafel).toContainText('wird nachgereicht');
	await milchgetraenkFuerGiangAntippen(handy);

	await expect(tafel).toBeHidden({ timeout: 15_000 });
	await expect(kueche.getByRole('link', AKTIV)).toBeVisible();
	await expect(kueche.getByText('Shot läuft')).toBeHidden();
});

test('endet ein Shot ohne Bestellung, verschwindet „Shot läuft“ auf demselben Gerät von selbst', async ({
	browser
}) => {
	test.setTimeout(90_000);
	const page = await geraetFreischalten(browser);
	await neuePackungLaden(page);
	await kurveAbspielen(page);
	const direktZuGiang = page.getByRole('link', { name: 'Zum Start' });
	await direktZuGiang.evaluate((link) => link.setAttribute('href', '/?person=G'));
	const begonnen = page.waitForResponse(adresseVon('shotBegonnen'), { timeout: 40_000 });
	const beendet = page.waitForResponse(adresseVon('shotAbbrechen'), { timeout: 60_000 });
	await direktZuGiang.click();
	await begonnen;
	await page.getByRole('button', { name: 'Milchgetränk' }).click();
	await expect(page.getByText('Shot läuft, danach bist du dran.')).toBeVisible();

	await beendet;
	await expect(page.getByText('Shot läuft')).toBeHidden({ timeout: 15_000 });
});

async function kurveAbspielen(page: Page): Promise<void> {
	await page.goto('/testpult', { waitUntil: 'networkidle' });
	await page.getByLabel('Kurve').selectOption('shot-2026-12-24T09-19-27');
	await page.getByRole('button', { name: 'Abspielen' }).click();
}
