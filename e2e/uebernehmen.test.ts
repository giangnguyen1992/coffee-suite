import { expect, test } from '@playwright/test';
import {
	AKTIV,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	neuePackungLaden,
	zurueckkehren
} from './geraete';

test('zwei Geräte zeigen denselben Stand, und Helena übernimmt die Maschine von Giang', async ({
	browser
}) => {
	const a = await geraetFreischalten(browser);
	const b = await geraetFreischalten(browser);
	await neuePackungLaden(a);

	await b.goto('/', { waitUntil: 'networkidle' });
	await giangsMilchgetraenkAntippen(a);
	await expect(a.getByRole('main')).toContainText(/Mahlgrad\s*21\s*Kaffee rein\s*18\sg/);

	await expect(b.getByText('ist aktiv')).toBeHidden();
	await zurueckkehren(b);
	await b.getByRole('link', AKTIV).click();
	await expect(b.getByRole('heading', AKTIV)).toBeVisible();
	await expect(b.getByRole('main')).toContainText(/Mahlgrad\s*21\s*Kaffee rein\s*18\sg/);

	await b.getByRole('link', { name: 'Start' }).click();
	await b.getByRole('link', { name: 'Helena' }).click();
	await b.getByRole('button', { name: /^Milchgetränk/ }).click();
	const frage = b.getByRole('dialog', { name: 'Giang ist noch dran. Übernehmen?' });
	await frage.getByRole('button', { name: 'Übernehmen' }).click();
	await expect(b.getByRole('heading', { name: 'H Milchgetraenk ist aktiv' })).toBeVisible({
		timeout: 15_000
	});

	await expect(a.getByRole('heading', AKTIV)).toBeVisible();
	await zurueckkehren(a);
	await expect(a.getByText('Helena ist dran')).toBeVisible();
	await expect(a.getByText(AKTIV.name)).toBeHidden();
});
