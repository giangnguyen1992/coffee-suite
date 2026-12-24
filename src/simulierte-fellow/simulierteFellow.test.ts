import { expect, test } from 'vite-plus/test';
import { simulierteFellowStarten } from './index';
import { ansprechen, GERAET, PROFIL } from './vorbereitung';

test('die simulierte Fellow verzögert wie gemessen und lehnt ab wie die echte', async () => {
	for (const tempo of ['gemessen', 'sofort'] as const) {
		let uhr = 0;
		const fellow = await simulierteFellowStarten({ port: 0, tempo, uhr: () => uhr });
		const { senden, geraet, profile, anlegen } = await ansprechen(fellow.adresse);
		const aktiv = async () => (await geraet()).activeProfileId;
		const synced = async (id: string) => (await profile()).find((p) => p.id === id)?.synced;
		const erstNach = async (dauer: number, lesen: () => Promise<unknown>, neu: unknown) => {
			if (tempo === 'gemessen') {
				uhr += dauer - 1;
				expect(await lesen(), `1 ms vor ${dauer}`).not.toEqual(neu);
				uhr += 1;
			}
			expect(await lesen(), `nach ${dauer}`).toEqual(neu);
		};
		try {
			const vonAnfangAn = await profile();
			const ordner = vonAnfangAn.map(({ folder }) => folder);
			expect(ordner.filter((name) => name === 'Fellow')).toHaveLength(7);
			expect(ordner.filter((name) => name === 'Drops')).toHaveLength(9);
			expect(ordner.filter((name) => name === 'custom')).toHaveLength(2);
			expect(vonAnfangAn).toContainEqual(expect.objectContaining({ notes: null }));

			const id = await anlegen({ title: 'Eins' });
			await erstNach(1000, () => synced(id), true);
			const pfad = `${GERAET}/profiles/${id}`;
			let { settingsVersion } = await geraet();
			const geaendert = { dose: 17, settingsVersion: ++settingsVersion };
			expect(await senden('PATCH', pfad, geaendert)).toMatchObject({
				status: 200,
				inhalt: { id, title: 'Eins', dose: 17 }
			});
			await erstNach(1000, () => synced(id), true);

			const umschalten = { profileId: id, settingsVersion: ++settingsVersion };
			const umgeschaltet = await senden('PATCH', `${GERAET}/active-profile`, umschalten);
			expect(umgeschaltet).toEqual({ status: 204, inhalt: null });
			await erstNach(2000, aktiv, id);

			const [werksprofil] = vonAnfangAn;
			fellow.amDisplayWechseln(String(werksprofil?.id));
			await erstNach(3500, aktiv, werksprofil?.id);

			const kaputt = { ...PROFIL, dose: 31, ratio: 0.9, preInfusionHoldPressure: 2.5 };
			expect(
				await senden('POST', `${GERAET}/profiles`, {
					...kaputt,
					infusion: Array.from({ length: 11 }, () => ({ duration: 121, pressure: 9 })),
					settingsVersion: settingsVersion + 1
				})
			).toEqual({
				status: 400,
				inhalt: {
					statusCode: 400,
					message: expect.arrayContaining(
						['dose', 'ratio', 'preInfusionHoldPressure', 'infusion', 'infusion.10.duration'].map(
							(feld) => expect.stringMatching(new RegExp(`^${feld}: `))
						)
					)
				}
			});

			const vorher = await profile();
			for (const version of [settingsVersion, settingsVersion - 1, undefined]) {
				for (const [methode, ziel, inhalt] of [
					['POST', `${GERAET}/profiles`, PROFIL],
					['PATCH', pfad, { dose: 20 }],
					['PATCH', `${GERAET}/active-profile`, { profileId: id }],
					['DELETE', pfad, {}]
				] as const) {
					const abgelehnt = await senden(methode, ziel, { ...inhalt, settingsVersion: version });
					expect(abgelehnt.status, `${methode} ${ziel} ${version}`).toBe(400);
				}
			}
			expect(await profile()).toEqual(vorher);
			expect(await aktiv()).toBe(werksprofil?.id);

			for (let nummer = 2; nummer <= 11; nummer++) await anlegen({ title: `Nummer ${nummer}` });
			expect(await profile()).toHaveLength(vonAnfangAn.length + 11);
			settingsVersion = (await geraet()).settingsVersion + 1;
			expect((await senden('DELETE', pfad, { settingsVersion })).status).toBe(204);
			expect(await synced(id)).toBeUndefined();
			expect((await senden('DELETE', pfad, { settingsVersion })).status).toBe(404);
			expect((await fetch(`${fellow.adresse}${GERAET}`)).status).toBe(401);
		} finally {
			await fellow.beenden();
		}
	}
});
