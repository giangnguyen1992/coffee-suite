import { expect, test } from '@playwright/test';
import {
	AKTIV,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	neuePackungLaden,
	zurueckkehren
} from './geraete';

test('der Shot erscheint von selbst, das andere Gerät zeigt „Shot läuft“, und danach ist niemand mehr dran', async ({
	browser
}) => {
	test.setTimeout(120_000);
	const kueche = await geraetFreischalten(browser);
	const handy = await geraetFreischalten(browser);
	await neuePackungLaden(kueche);
	await giangsMilchgetraenkAntippen(kueche);
	await handy.goto('/', { waitUntil: 'networkidle' });
	await expect(handy.getByRole('link', AKTIV)).toBeVisible();

	await kueche.goto('/testpult', { waitUntil: 'networkidle' });
	await kueche.getByLabel('Kurve').selectOption('shot-2026-12-24T09-19-27');
	await kueche.getByRole('button', { name: 'Abspielen' }).click();
	await kueche.getByRole('link', { name: 'Zum Start' }).click();
	await expect(kueche.getByRole('link', AKTIV)).toBeVisible();

	const shot = kueche.getByRole('dialog');
	await expect(shot).toContainText('Ziel 32,4 g', { timeout: 40_000 });
	await expect(shot).toContainText('Druck, geplant: 9 bar');
	await zurueckkehren(handy);
	await expect(handy.getByText('Shot läuft')).toBeVisible();
	await expect(handy.getByText('ist aktiv')).toBeHidden();

	await expect(shot.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 25_000 });
	await expect(shot).toBeHidden({ timeout: 15_000 });
	await expect(kueche.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
	await expect(kueche.getByText('Shot gespeichert: 35,6 g in 11,8 s')).toBeVisible();
	await zurueckkehren(handy);
	await expect(handy.getByText('Shot läuft')).toBeHidden();
	for (const geraet of [kueche, handy]) {
		await geraet.getByRole('heading', { name: 'Wer hat Durst?' }).click();
		await expect(geraet.getByText('Shot gespeichert')).toBeHidden();
		await expect(geraet.getByText('ist aktiv')).toBeHidden();
	}
});
