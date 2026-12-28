import { expect, test } from '@playwright/test';
import {
	AKTIV,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	neuePackungLaden
} from './geraete';

const ABGELEHNTER = {
	shotId: '0b9c3c3e-6c0e-4f5c-9a51-3f1f0a8d2b77',
	tropfenUm: Date.parse('2026-01-05T08:12:00+01:00'),
	dosis: 99,
	ertrag: 30.1,
	laufzeit: 9.9
};

test('ein abgelehnter Shot meldet sich, hält den nächsten nicht auf und lässt sich verwerfen', async ({
	browser
}) => {
	test.setTimeout(120_000);
	const page = await geraetFreischalten(browser);
	await neuePackungLaden(page);
	await giangsMilchgetraenkAntippen(page);
	await page.goto('/testpult', { waitUntil: 'networkidle' });
	await page.getByLabel('Kurve').selectOption('shot-2026-12-24T09-19-27');
	await page.getByRole('button', { name: 'Abspielen' }).click();
	await page.getByRole('link', { name: 'Zum Start' }).click();
	await expect(page.getByRole('link', AKTIV)).toBeVisible();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({
		timeout: 65_000
	});

	await page.evaluate((abgelehnter) => {
		const anfang = 'bohnzo:wartender-shot:';
		const juengerer = Object.keys(localStorage).find((name) => name.startsWith(anfang)) ?? '';
		const aelterer = { ...JSON.parse(localStorage.getItem(juengerer) ?? ''), ...abgelehnter };
		localStorage.setItem(anfang + abgelehnter.shotId, JSON.stringify(aelterer));
	}, ABGELEHNTER);
	await page.reload();
	await expect(page.getByText('Shot nachgereicht: 35,6 g in 11,8 s')).toBeVisible();

	const hinweis = page.getByRole('button', { name: 'Shot nicht gespeichert' });
	await expect(hinweis).toContainText('8:12, Milchgetränk');
	await hinweis.click();
	await expect(
		dialog.getByRole('heading', { name: 'Dieser Shot lässt sich nicht speichern' })
	).toBeVisible();
	for (const angabe of [
		'Milchgetränk',
		'8:12',
		'30,1 g in 9,9 s',
		'Mit den Angaben stimmt etwas nicht, der Server nimmt sie nicht an.'
	]) {
		await expect(dialog).toContainText(angabe);
	}
	await dialog.getByRole('button', { name: 'Verwerfen' }).click();
	await expect(dialog.getByRole('heading', { name: 'Wirklich verwerfen?' })).toBeFocused();
	await dialog.getByRole('button', { name: 'Ja, verwerfen' }).click();
	await expect(dialog).toBeHidden();
	await expect(hinweis).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeFocused();

	await page.reload({ waitUntil: 'networkidle' });
	await expect(hinweis).toBeHidden();
	await page.getByRole('link', { name: 'Verlauf' }).click();
	const heutige = page.getByRole('region', { name: 'Heute' }).getByRole('link');
	await expect(heutige).toHaveCount(1);
	await expect(heutige).toContainText('35,6 g in 11,8 s');
});
