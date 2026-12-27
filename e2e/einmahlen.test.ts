import { expect, test } from '@playwright/test';
import {
	AKTIV,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	neuePackungLaden,
	zurueckkehren
} from './geraete';

test('bei einer neuen Bohne trägt Giang statt des Vorschlags eine andere Zahl ein, und beide Geräte zeigen sie', async ({
	browser
}) => {
	const a = await geraetFreischalten(browser);
	const b = await geraetFreischalten(browser);
	await neuePackungLaden(a);

	await a.goto('/', { waitUntil: 'networkidle' });
	await a.getByRole('button', { name: 'Nordlicht' }).click();
	await a.getByRole('button', { name: 'Kiruna' }).click();
	await a
		.getByRole('dialog', { name: 'Ist Nordlicht leer?' })
		.getByRole('button', { name: 'Ja, leer' })
		.click();
	await expect(a.getByRole('button', { name: 'Kiruna' })).toBeVisible();
	await giangsMilchgetraenkAntippen(a);
	const vorschlag =
		/Mahlgrad, Vorschlag\s*20\s*Kaffee rein\s*18\sg\s*wie bei Nordlicht\s*Eingestellt/;
	await expect(a.getByRole('main')).toContainText(vorschlag);
	await b.goto('/', { waitUntil: 'networkidle' });
	await b.getByRole('link', AKTIV).click();
	await expect(b.getByRole('main')).toContainText(vorschlag);

	await a.getByRole('button', { name: 'Andere Zahl' }).click();
	const frage = a.getByRole('dialog', { name: 'Worauf steht die Mühle?' });
	const feld = frage.getByLabel('Mahlgrad');
	await expect(feld).toBeFocused();
	await expect(feld).toHaveValue('20');
	await a.keyboard.type('22,5');
	await frage.getByRole('button', { name: 'Eintragen' }).click();
	await expect(frage).toBeHidden();

	await zurueckkehren(b);
	for (const geraet of [a, b]) {
		await expect(geraet.getByRole('main')).toContainText(/Mahlgrad\s*22,5\s*Kaffee rein/);
		await expect(geraet.getByText('Mühle umstellen: 21 → 22,5')).toBeVisible();
	}
});
