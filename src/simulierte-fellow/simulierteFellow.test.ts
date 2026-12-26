import { expect, test, vi } from 'vite-plus/test';
import { simulierteFellowStarten } from './index';
import type { Steuerungsbefehl, Steuerungsstand } from './steuerung';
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

test('über /steuerung lässt sich jeder Fehler einschalten und zurücknehmen', async () => {
	let uhr = 0;
	const fellow = await simulierteFellowStarten({ port: 0, tempo: 'sofort', uhr: () => uhr });
	const { adresse } = fellow;
	const steuern = async (befehl?: object): Promise<{ status: number; stand: Steuerungsstand }> => {
		const antwort = await fetch(`${adresse}/steuerung`, {
			...(befehl && { method: 'POST', body: JSON.stringify(befehl) }),
			headers: { 'Content-Type': 'application/json' }
		});
		return { status: antwort.status, stand: await antwort.json() };
	};
	const gesteuert = async (befehl: Steuerungsbefehl) => {
		const { status, stand } = await steuern(befehl);
		expect(status, JSON.stringify(befehl)).toBe(200);
		expect((await steuern()).stand).toEqual(stand);
		return stand;
	};
	const rufen = async (pfad: string, kopf: Record<string, string>, inhalt?: object) => {
		const antwort = await fetch(`${adresse}${pfad}`, {
			headers: kopf,
			...(inhalt && { method: 'POST', body: JSON.stringify(inhalt) })
		});
		return { status: antwort.status, inhalt: await antwort.json() };
	};
	const json = { 'Content-Type': 'application/json' };
	const zugang = { email: 'a@b.invalid', password: 'x' };
	const anmelden = (kopf = json) => rufen('/v1/auth/login', kopf, zugang);
	const mit = (token: string) => ({ ...json, Authorization: `Bearer ${token}` });
	const gilt = async (token: string) => (await rufen(GERAET, mit(token))).status === 200;
	const erneuern = (token: string, refreshToken: string) =>
		rufen('/v2/auth/refresh-token', mit(token), { refreshToken });
	const einzeln = ({ profile }: Steuerungsstand, id: string) => profile.find((p) => p.id === id);

	try {
		const { accessToken: erstes, refreshToken } = (await anmelden()).inhalt;
		uhr += 15 * 60_000 - 1;
		expect(await gilt(erstes)).toBe(true);
		uhr += 1;
		expect(await gilt(erstes)).toBe(false);
		expect((await erneuern('unbekannt', refreshToken)).status).toBe(401);
		expect((await erneuern(erstes, 'unbekannt')).status).toBe(401);
		const { accessToken: zweites, ...rest } = (await erneuern(erstes, refreshToken)).inhalt;
		expect(rest).toEqual({});
		expect(await gilt(zweites)).toBe(true);

		await gesteuert({ ereignis: 'token-ablaufen' });
		expect(await gilt(zweites)).toBe(false);
		const { accessToken: token } = (await erneuern(zweites, refreshToken)).inhalt;
		expect(await gilt(token)).toBe(true);

		const ohneJson = { 'Content-Type': 'text/plain', Authorization: `Bearer ${token}` };
		expect((await anmelden(ohneJson)).status).toBe(401);
		const profil = { ...PROFIL, settingsVersion: 2_000_000_000 };
		expect((await rufen(`${GERAET}/profiles`, ohneJson, profil)).status).toBe(400);

		const vorher = await gesteuert({ schalter: 'nicht-erreichbar', an: true });
		expect(vorher.schalter).toEqual({
			'nicht-erreichbar': true,
			'login-ungueltig': false,
			'synced-bleibt-false': false
		});
		const bisher = fellow.anfragen.length;
		let beantwortet = false;
		const haengt = rufen(`${GERAET}/profiles`, mit(token), profil).finally(
			() => (beantwortet = true)
		);
		const abgebrochen = expect(haengt).rejects.toThrow();
		await vi.waitFor(() => expect(fellow.anfragen).toHaveLength(bisher + 1));
		await steuern();
		expect(beantwortet).toBe(false);
		const wiederDa = await gesteuert({ schalter: 'nicht-erreichbar', an: false });
		await abgebrochen;
		expect(wiederDa.profile).toEqual(vorher.profile);
		expect(await gilt(token)).toBe(true);
		expect(fellow.anfragen.slice(bisher)).toHaveLength(2);

		await gesteuert({ schalter: 'login-ungueltig', an: true });
		expect(await gilt(token)).toBe(false);
		expect((await erneuern(token, refreshToken)).status).toBe(401);
		expect((await anmelden()).status).toBe(401);
		await gesteuert({ schalter: 'login-ungueltig', an: false });
		expect(await gilt(token)).toBe(false);
		const { accessToken: neues } = (await anmelden()).inhalt;
		expect(await gilt(neues)).toBe(true);

		await gesteuert({ schalter: 'synced-bleibt-false', an: true });
		const geaendert = await gesteuert({ ereignis: 'fellow-app-aendern', profilId: 'fremd-1' });
		expect(einzeln(geaendert, 'fremd-1')).toMatchObject({ synced: false, aenderbar: true });
		expect(einzeln(geaendert, 'fremd-1')?.dosis).not.toBe(einzeln(vorher, 'fremd-1')?.dosis);
		expect(einzeln(geaendert, 'werk-1')).toMatchObject({ aenderbar: false });
		uhr += 60_000;
		expect(einzeln((await steuern()).stand, 'fremd-1')?.synced).toBe(false);
		const synchron = await gesteuert({ schalter: 'synced-bleibt-false', an: false });
		expect(einzeln(synchron, 'fremd-1')?.synced).toBe(true);

		const amDisplay = await gesteuert({ ereignis: 'am-display-waehlen', profilId: 'fremd-2' });
		expect(amDisplay.profile.filter(({ aktiv }) => aktiv)).toMatchObject([
			{ id: 'fremd-2', name: 'Ohne alles', notizen: null, dosis: 18 }
		]);

		const version = async () => (await rufen(GERAET, mit(neues))).inhalt.settingsVersion;
		const bisherige = await version();
		await gesteuert({ ereignis: 'fellow-app-aendern', profilId: 'fremd-2' });
		expect(await version()).toBe(bisherige + 1);
		const ohne = await gesteuert({ ereignis: 'fellow-app-loeschen', profilId: 'fremd-2' });
		expect(await version()).toBe(bisherige + 2);
		expect(einzeln(ohne, 'fremd-2')).toBeUndefined();

		for (const [befehl, status] of [
			[{ ereignis: 'fellow-app-aendern', profilId: 'werk-1' }, 400],
			[{ ereignis: 'fellow-app-loeschen', profilId: 'drop-1' }, 400],
			[{ ereignis: 'am-display-waehlen', profilId: 'fremd-2' }, 404],
			[{ ereignis: 'am-display-waehlen' }, 400],
			[{ schalter: 'token-ablaufen', an: true }, 400],
			[{ schalter: 'login-ungueltig' }, 400]
		] as const) {
			expect((await steuern(befehl)).status, JSON.stringify(befehl)).toBe(status);
		}
		expect((await steuern()).stand).toEqual(ohne);
	} finally {
		await fellow.beenden();
	}
});

test('synced fehlt bei jedem Profil, bis es jemand schreibt', async () => {
	const fellow = await simulierteFellowStarten({ port: 0, tempo: 'sofort', uhr: () => 0 });
	try {
		const { senden, geraet, profile, anlegen } = await ansprechen(fellow.adresse);
		const syncedZeigen = async () => {
			const imTestpult = (await senden('GET', '/steuerung')).inhalt.profile;
			return [await profile(), imTestpult].map((liste: { id: string; synced?: unknown }[]) =>
				liste.filter((profil) => 'synced' in profil).map(({ id, synced }) => [id, synced])
			);
		};
		const schreiben = async (pfad: string, inhalt: object) => {
			const settingsVersion = (await geraet()).settingsVersion + 1;
			const { status } = await senden('PATCH', `${GERAET}${pfad}`, { ...inhalt, settingsVersion });
			expect(status, pfad).toBeLessThan(300);
		};

		expect(await profile()).toHaveLength(18);
		await schreiben('/active-profile', { profileId: 'fremd-1' });
		expect(await syncedZeigen()).toEqual([[], []]);

		await schreiben('/profiles/werk-2', { dose: 17 });
		fellow.steuern({ ereignis: 'fellow-app-aendern', profilId: 'fremd-2' });
		const geschriebene = [
			['werk-2', true],
			['fremd-2', true],
			[await anlegen(), true]
		];
		expect(await syncedZeigen()).toEqual([geschriebene, geschriebene]);
	} finally {
		await fellow.beenden();
	}
});
