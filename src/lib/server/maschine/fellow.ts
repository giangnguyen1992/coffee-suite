import { createFellowClient, FellowApiError, type FellowSession } from 'fellow-es1';
import { z } from 'zod';
import { FellowFehler, lehntKlarAb } from './fellowFehler.ts';
import { mitFrist } from './frist.ts';
import type { Sollprofil } from './profil.ts';

const USER_AGENT = 'Fellow/5 CFNetwork/1568.300.101 Darwin/24.2.0';
const GEDULD_JE_ANFRAGE = 10_000;

const sitzungSchema = z.object({
	email: z.string(),
	accessToken: z.string().min(1),
	refreshToken: z.string().min(1).optional()
});

const geraetSchema = z.looseObject({ activeProfileId: z.string().min(1).nullable() });

const profileSchema = z.array(
	z.looseObject({
		id: z.string().min(1),
		folder: z.string().trim().toLowerCase().optional().catch(undefined)
	})
);

export type Profil = z.infer<typeof profileSchema>[number];

export interface Stand {
	aktiveId: string | null;
	geraet: z.infer<typeof geraetSchema>;
	profile: Profil[];
	hoechsteVersion: number;
}

export interface Zugang {
	email: string;
	passwort: string;
}

export interface Sitzungsspeicher {
	sitzung?: FellowSession;
}

export interface Schreibwache {
	vorher(): void;
	abgelehnt(): void;
}

const OHNE_WACHE: Schreibwache = { vorher: ueberlesen, abgelehnt: ueberlesen };

export type Fellow = Awaited<ReturnType<typeof fellowVerbinden>>;

export async function fellowVerbinden({
	host,
	zugang,
	speicher,
	signal,
	schreibwache = OHNE_WACHE
}: {
	host: string;
	zugang: Zugang;
	speicher: Sitzungsspeicher;
	signal: AbortSignal;
	schreibwache?: Schreibwache;
}) {
	const client = createFellowClient({ userAgent: USER_AGENT, host, fetch: holen });
	const schreibclient = createFellowClient({ userAgent: USER_AGENT, host, fetch: schreiben });
	const anmeldeclient = createFellowClient({ userAgent: USER_AGENT, host, fetch: einmalAnmelden });
	const geheimnisse = new Set([zugang.email, zugang.passwort]);
	let sitzung: FellowSession | undefined;
	let hatSichAngemeldet = false;
	if (speicher.sitzung) benutzen(speicher.sitzung);
	const geraete = await mitSitzung((aktuelle) => client.listDevices(aktuelle));
	const geraetId = geraete.find(({ family }) => family === 'espresso')?.id;
	if (geraetId === undefined) {
		throw new FellowFehler('unerwartet', 'Im Fellow-Konto gibt es keine Series 1');
	}
	const geraetepfad = `/v2/solo/devices/${encodeURIComponent(geraetId)}`;

	function holen(ziel: string | URL | Request, init?: RequestInit): Promise<Response> {
		return mitFrist(GEDULD_JE_ANFRAGE, async (frist) => {
			try {
				const antwort = await fetch(ziel, {
					...init,
					redirect: 'error',
					signal: AbortSignal.any([signal, frist])
				});
				return new Response((await antwort.text()) || null, antwort);
			} catch {
				throw new FellowFehler('stoerung', 'Keine Antwort von Fellow');
			}
		});
	}

	async function schreiben(...anfrage: Parameters<typeof holen>): Promise<Response> {
		schreibwache.vorher();
		const antwort = await holen(...anfrage);
		if (lehntKlarAb(antwort.status)) schreibwache.abgelehnt();
		return antwort;
	}

	async function einmalAnmelden(...anfrage: Parameters<typeof holen>): Promise<Response> {
		const antwort = await holen(...anfrage);
		if (antwort.ok) return antwort;
		const { status } = antwort;
		const art = lehntKlarAb(status) ? 'login-ungueltig' : 'stoerung';
		throw new FellowFehler(art, `Fellow antwortet mit ${status} auf die Anmeldung`, { status });
	}

	async function anmelden(): Promise<FellowSession> {
		if (hatSichAngemeldet) {
			throw new FellowFehler('unerwartet', 'Fellow lehnt auch das neue Token ab', { status: 401 });
		}
		hatSichAngemeldet = true;
		return merken(await anmeldeclient.login(zugang.email, zugang.passwort));
	}

	async function erneuern(abgelaufene: FellowSession): Promise<FellowSession> {
		if (speicher.sitzung && speicher.sitzung !== abgelaufene) return benutzen(speicher.sitzung);
		if (abgelaufene.refreshToken !== undefined) {
			try {
				return merken(await client.refresh(abgelaufene));
			} catch (fehler) {
				const eingeordnet = einordnen(fehler);
				if (eingeordnet.art === 'stoerung') throw eingeordnet;
				vergessen(abgelaufene);
				if (eingeordnet.status === undefined) throw eingeordnet;
			}
		}
		return anmelden();
	}

	function merken(neue: FellowSession): FellowSession {
		return (speicher.sitzung = benutzen(sitzungSchema.parse(neue)));
	}

	function benutzen(neue: FellowSession): FellowSession {
		geheimnisse.add(neue.accessToken);
		if (neue.refreshToken !== undefined) geheimnisse.add(neue.refreshToken);
		return (sitzung = neue);
	}

	function vergessen(unbrauchbare: FellowSession): void {
		if (speicher.sitzung === unbrauchbare) speicher.sitzung = undefined;
	}

	async function mitSitzung<Ergebnis>(
		anfrage: (sitzung: FellowSession) => Promise<Ergebnis>
	): Promise<Ergebnis> {
		try {
			sitzung ??= await anmelden();
			const ergebnis = await anfrage(sitzung).catch(async (fehler: unknown) => {
				if (!sitzung || !istAbgelaufen(fehler)) throw fehler;
				return anfrage(await erneuern(sitzung));
			});
			signal.throwIfAborted();
			return ergebnis;
		} catch (fehler) {
			if (sitzung && istAbgelaufen(fehler)) vergessen(sitzung);
			throw einordnen(fehler);
		}
	}

	function einordnen(fehler: unknown): FellowFehler {
		if (fehler instanceof FellowFehler) return fehler;
		if (!(fehler instanceof FellowApiError)) {
			const grund = fehler instanceof Error ? schwaerzen(fehler.message) : null;
			return new FellowFehler('unerwartet', 'Fellow antwortet anders als erwartet', { grund });
		}
		const { status, path, reason } = fehler;
		return new FellowFehler(
			lehntKlarAb(status) ? 'unerwartet' : 'stoerung',
			`Fellow antwortet mit ${status} auf ${path}`,
			{ status, grund: reason && schwaerzen(reason) }
		);
	}

	function schwaerzen(text: string): string {
		return [...geheimnisse]
			.toSorted((a, b) => b.length - a.length)
			.reduce((bisher, geheimnis) => bisher.replaceAll(geheimnis, '█'), text);
	}

	function amGeraet<Ergebnis>(
		methode: 'GET' | 'PATCH' | 'DELETE',
		pfad: string,
		auswerten: (antwort: Response) => Ergebnis | Promise<Ergebnis>,
		inhalt?: object
	): Promise<Ergebnis> {
		const senden = methode === 'GET' ? holen : schreiben;
		return mitSitzung(async ({ accessToken }) => {
			const antwort = await senden(`${host}${geraetepfad}${pfad}`, {
				method: methode,
				headers: {
					'Content-Type': 'application/json',
					'User-Agent': USER_AGENT,
					Authorization: `Bearer ${accessToken}`
				},
				body: inhalt && JSON.stringify(inhalt)
			});
			if (antwort.ok) return auswerten(antwort);
			const grund: unknown = await antwort.json().catch(() => null);
			throw new FellowApiError(antwort.status, `${geraetepfad}${pfad}`, grund);
		});
	}

	return {
		async tokenErneuern(): Promise<void> {
			if (!sitzung) return;
			try {
				merken(await client.refresh(sitzung));
			} catch (fehler) {
				throw einordnen(fehler);
			}
		},
		async lesen(): Promise<Stand> {
			const profile = await amGeraet('GET', '/profiles', async (antwort) =>
				profileSchema.parse(await antwort.json())
			);
			const geraet = await amGeraet('GET', '', async (antwort) =>
				geraetSchema.parse(await antwort.json())
			);
			const versionen = [geraet, ...profile]
				.map(({ settingsVersion }) => settingsVersion)
				.filter((version) => typeof version === 'number');
			return {
				aktiveId: geraet.activeProfileId,
				geraet,
				profile,
				hoechsteVersion: Math.max(0, ...versionen)
			};
		},
		anlegen(soll: Sollprofil, settingsVersion: number): Promise<string> {
			return mitSitzung(async (aktuelle) => {
				const inhalt = { ...soll, settingsVersion };
				const angelegt = await schreibclient.createProfile(aktuelle, geraetId, inhalt);
				return z.object({ id: z.string().min(1) }).parse(angelegt).id;
			});
		},
		async aendern(id: string, soll: Sollprofil, settingsVersion: number): Promise<void> {
			await mitSitzung((aktuelle) =>
				schreibclient.updateProfile(aktuelle, geraetId, id, { ...soll, settingsVersion })
			);
		},
		async umschalten(profileId: string, settingsVersion: number): Promise<void> {
			await amGeraet('PATCH', '/active-profile', ueberlesen, { profileId, settingsVersion });
		},
		async loeschen(id: string, settingsVersion: number): Promise<void> {
			const pfad = `/profiles/${encodeURIComponent(id)}`;
			await amGeraet('DELETE', pfad, ueberlesen, { settingsVersion }).catch((fehler: unknown) => {
				if (!(fehler instanceof FellowFehler) || fehler.status !== 404) throw fehler;
			});
		}
	};
}

export function naechsteVersion({ hoechsteVersion }: Stand, jetzt: Date): number {
	return Math.max(hoechsteVersion + 1, Math.floor(jetzt.getTime() / 1000));
}

function ueberlesen(): void {}

function istAbgelaufen(fehler: unknown): boolean {
	return fehler instanceof FellowApiError && fehler.status === 401;
}
