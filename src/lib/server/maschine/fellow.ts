import { createFellowClient, FellowApiError } from 'fellow-es1';
import { z } from 'zod';
import { fellowZugangLesen } from '../umgebung';
import type { Sollprofil } from './profil';

const USER_AGENT = 'Fellow/5 CFNetwork/1568.300.101 Darwin/24.2.0';

const geraetSchema = z.looseObject({ activeProfileId: z.string().nullish() });

const profileSchema = z.array(
	z.looseObject({ folder: z.string().trim().toLowerCase().optional().catch(undefined) })
);

export type Profil = z.infer<typeof profileSchema>[number];

export interface Stand {
	aktiveId: string | null;
	profile: Profil[];
	hoechsteVersion: number;
}

export type Fellow = Awaited<ReturnType<typeof fellowAnmelden>>;

export async function fellowAnmelden(host: string) {
	const { email, passwort } = fellowZugangLesen();
	const client = createFellowClient({ userAgent: USER_AGENT, host, fetch: ohneWeiterleitung });
	const sitzung = await client.login(email, passwort).catch((fehler: unknown) => {
		if (!(fehler instanceof FellowApiError)) throw fehler;
		throw new FellowApiError(fehler.status, fehler.path, null);
	});
	const geraet = (await client.listDevices(sitzung)).find(({ family }) => family === 'espresso');
	if (!geraet) throw new Error('Im Fellow-Konto gibt es keine Series 1');
	const { id: geraetId } = geraet;

	async function amGeraet(pfad: string, methode = 'GET', inhalt?: object): Promise<Response> {
		const ganzerPfad = `/v2/solo/devices/${encodeURIComponent(geraetId)}${pfad}`;
		const antwort = await ohneWeiterleitung(`${host}${ganzerPfad}`, {
			method: methode,
			headers: {
				'Content-Type': 'application/json',
				'User-Agent': USER_AGENT,
				Authorization: `Bearer ${sitzung.accessToken}`
			},
			body: inhalt && JSON.stringify(inhalt)
		});
		if (antwort.ok) return antwort;
		const grund: unknown = await antwort.json().catch(() => null);
		throw new FellowApiError(antwort.status, ganzerPfad, grund);
	}

	return {
		async lesen(): Promise<Stand> {
			const profile = profileSchema.parse(await client.listProfiles(sitzung, geraetId));
			const maschine = geraetSchema.parse(await (await amGeraet('')).json());
			const versionen = [maschine, ...profile]
				.map(({ settingsVersion }) => settingsVersion)
				.filter((version) => typeof version === 'number');
			return {
				aktiveId: maschine.activeProfileId ?? null,
				profile,
				hoechsteVersion: Math.max(0, ...versionen)
			};
		},
		async anlegen(soll: Sollprofil, settingsVersion: number): Promise<string> {
			const angelegt = await client.createProfile(sitzung, geraetId, { ...soll, settingsVersion });
			return z.object({ id: z.string().min(1) }).parse(angelegt).id;
		},
		async aendern(id: string, soll: Sollprofil, settingsVersion: number): Promise<void> {
			await client.updateProfile(sitzung, geraetId, id, { ...soll, settingsVersion });
		},
		async umschalten(profileId: string, settingsVersion: number): Promise<void> {
			await amGeraet('/active-profile', 'PATCH', { profileId, settingsVersion });
		}
	};
}

function ohneWeiterleitung(ziel: string | URL | Request, init?: RequestInit): Promise<Response> {
	return fetch(ziel, { ...init, redirect: 'error' });
}
