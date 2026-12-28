import { expect, test } from '@playwright/test';
import {
	adresseVon,
	AKTIV,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	neuePackungLaden,
	zurueckkehren
} from './geraete';

test('„Kein Shot“ verwirft den Fehlalarm auf allen Geräten, und der echte Shot danach zählt', async ({
	browser
}) => {
	test.setTimeout(120_000);
	const kueche = await geraetFreischalten(browser);
	const handy = await geraetFreischalten(browser);
	await neuePackungLaden(kueche);
	await handy.goto('/verlauf', { waitUntil: 'networkidle' });
	const eintraege = handy.getByRole('main').getByRole('link', { name: / g in / });
	const vorher = await eintraege.allInnerTexts();
	await giangsMilchgetraenkAntippen(kueche);
	await handy.goto('/', { waitUntil: 'networkidle' });

	await kueche.goto('/testpult', { waitUntil: 'networkidle' });
	await kueche.getByLabel('Kurve').selectOption('fehlalarm-4-g-dann-shot-1');
	await kueche.getByRole('button', { name: 'Abspielen' }).click();
	const begonnen = kueche.waitForResponse(adresseVon('shotBegonnen'), { timeout: 30_000 });
	await kueche.getByRole('link', { name: 'Zum Start' }).click();
	const shot = kueche.getByRole('dialog');
	await expect(shot).toContainText('Ziel 32,4 g', { timeout: 30_000 });
	await expect(shot.getByRole('heading')).toBeFocused();
	await kueche.keyboard.press('Enter');
	await begonnen;
	await zurueckkehren(handy);
	await expect(handy.getByText('Shot läuft')).toBeVisible();
	await expect(shot).toBeVisible();

	const beendet = kueche.waitForResponse(adresseVon('shotAbbrechen'));
	await shot.getByRole('button', { name: 'Kein Shot' }).click();
	await expect(shot).toBeHidden({ timeout: 1000 });
	await expect(kueche.getByRole('link', AKTIV)).toBeVisible();
	await beendet;
	await zurueckkehren(handy);
	await expect(handy.getByText('Shot läuft')).toBeHidden();
	await expect(handy.getByRole('link', AKTIV)).toBeVisible();
	await expect(shot).toBeHidden();

	await expect(shot).toContainText('Ziel 32,4 g', { timeout: 20_000 });
	await expect(kueche.getByText('Shot gespeichert: 35,5 g in 11,8 s')).toBeVisible({
		timeout: 45_000
	});
	await handy.goto('/verlauf', { waitUntil: 'networkidle' });
	expect(await eintraege.allInnerTexts()).toEqual([
		expect.stringContaining('35,5 g in 11,8 s'),
		...vorher
	]);
});
