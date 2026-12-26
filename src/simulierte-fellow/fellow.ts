import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { anfangsprofile, profilSchema, type Felder } from './profile.ts';
import {
	steuerungsstandSchema,
	type Schalter,
	type Steuerungsbefehl,
	type Steuerungsstand
} from './steuerung.ts';

export type Tempo = 'sofort' | 'gemessen';

const GERAET_ID = 'FS_SIMULIERT';
const ERSTE_VERSION = 1_766_000_000;
const TOKEN_GUELTIG = 15 * 60_000;
const EIGENER_ORDNER = 'custom';
const VERZOEGERUNGEN: Record<Tempo, { synced: number; umschalten: number; display: number }> = {
	sofort: { synced: 0, umschalten: 0, display: 0 },
	gemessen: { synced: 1000, umschalten: 2000, display: 3500 }
};

const loginSchema = z.object({ email: z.string().min(1), password: z.string().min(1) });
const erneuernSchema = z.object({ refreshToken: z.string() });

interface Gespeichert {
	felder: Felder;
	geschriebenUm: number | null;
	bleibtUnsynchron: boolean;
}

export class Ablehnung extends Error {
	readonly status: number;
	readonly gruende: string[];
	constructor(status: number, gruende: string[]) {
		super(gruende.join('; '));
		this.status = status;
		this.gruende = gruende;
	}
}

interface Anfrage {
	methode: string;
	pfad: string;
	token: string | undefined;
	inhalt: unknown;
}

export interface Antwort {
	status: number;
	inhalt?: unknown;
}

export function fellowErzeugen({ tempo, uhr }: { tempo: Tempo; uhr: () => number }) {
	const verzoegerung = VERZOEGERUNGEN[tempo];
	const schalter: Record<Schalter, boolean> = {
		'nicht-erreichbar': false,
		'login-ungueltig': false,
		'synced-bleibt-false': false
	};
	const ablaufzeiten = new Map<string, number>();
	const refreshTokens = new Set<string>();
	const profile = new Map<string, Gespeichert>(
		anfangsprofile(ERSTE_VERSION).map(([id, felder]) => [
			id,
			{ felder, geschriebenUm: null, bleibtUnsynchron: false }
		])
	);
	const wechsel = [{ profilId: 'werk-1', sichtbarAb: -Infinity }];
	let settingsVersion = ERSTE_VERSION;

	function aktivesProfil(): string | null {
		const id = wechsel.findLast(({ sichtbarAb }) => sichtbarAb <= uhr())?.profilId;
		if (id !== undefined && profile.has(id)) return id;
		return [...profile].find(([, { felder }]) => felder.isDefaultProfile)?.[0] ?? null;
	}

	function profilZeigen(id: string) {
		const { felder, geschriebenUm, bleibtUnsynchron } = profilVerlangen(id);
		const synced =
			geschriebenUm === null
				? undefined
				: !bleibtUnsynchron && uhr() - geschriebenUm >= verzoegerung.synced;
		return { ...felder, id, synced };
	}

	function profilVerlangen(id: string) {
		const profil = profile.get(id);
		if (!profil) throw new Ablehnung(404, [`Profile ${id} not found`]);
		return profil;
	}

	function geraetZeigen() {
		return {
			id: GERAET_ID,
			displayName: 'Espresso Series 1',
			deviceType: 'Solo',
			sku: '1SMB-EU',
			firmwareVersion: '2.5.15',
			isConnected: true,
			activeProfileId: aktivesProfil(),
			settingsVersion
		};
	}

	function schreibenPruefen<Form extends z.ZodRawShape>(
		schema: z.ZodObject<Form>,
		inhalt: unknown
	) {
		const mitVersion = z.object({ settingsVersion: z.number().gt(settingsVersion) });
		const version = mitVersion.safeParse(inhalt);
		const werte = schema.safeParse(inhalt);
		if (version.success && werte.success) {
			settingsVersion = version.data.settingsVersion;
			return werte.data;
		}
		throw new Ablehnung(
			400,
			[werte, version].flatMap(({ error }) =>
				(error?.issues ?? []).map(({ path, message }) => `${path.join('.')}: ${message}`)
			)
		);
	}

	function speichern(id: string, felder: Felder) {
		profile.set(id, {
			felder: { ...felder, settingsVersion },
			geschriebenUm: uhr(),
			bleibtUnsynchron: schalter['synced-bleibt-false']
		});
		return profilZeigen(id);
	}

	function wechseln(profilId: string, dauer: number): void {
		profilVerlangen(profilId);
		wechsel.push({ profilId, sichtbarAb: uhr() + dauer });
	}

	function anmelden(inhalt: unknown): Antwort {
		if (schalter['login-ungueltig'] || !loginSchema.safeParse(inhalt).success) throw abgelehnt();
		const refreshToken = randomUUID();
		refreshTokens.add(refreshToken);
		return { status: 201, inhalt: { accessToken: tokenAusgeben(), refreshToken } };
	}

	function erneuern(token: string | undefined, inhalt: unknown): Antwort {
		const { data } = erneuernSchema.safeParse(inhalt);
		if (token === undefined || !ablaufzeiten.has(token)) throw abgelehnt();
		if (!data || !refreshTokens.has(data.refreshToken)) throw abgelehnt();
		return { status: 201, inhalt: { accessToken: tokenAusgeben() } };
	}

	function tokenAusgeben(): string {
		const accessToken = randomUUID();
		ablaufzeiten.set(accessToken, uhr() + TOKEN_GUELTIG);
		return accessToken;
	}

	function amGeraet(methode: string, pfad: string, inhalt: unknown): Antwort {
		const profilId = /^\/profiles\/([^/]+)$/.exec(pfad)?.[1];
		if (profilId !== undefined) return amProfil(methode, profilId, inhalt);
		switch (`${methode} ${pfad}`) {
			case 'GET ':
				return { status: 200, inhalt: geraetZeigen() };
			case 'GET /profiles':
				return { status: 200, inhalt: [...profile.keys()].map(profilZeigen) };
			case 'POST /profiles': {
				const felder = schreibenPruefen(profilSchema, inhalt);
				const neues = speichern(randomUUID(), { ...felder, isDefaultProfile: false });
				return { status: 201, inhalt: neues };
			}
			case 'PATCH /active-profile': {
				const ziel = z.object({ profileId: z.string() }).safeParse(inhalt).data;
				if (ziel) profilVerlangen(ziel.profileId);
				const { profileId } = schreibenPruefen(z.object({ profileId: z.string() }), inhalt);
				wechseln(profileId, verzoegerung.umschalten);
				return { status: 204 };
			}
			default:
				throw nichtGefunden(methode, pfad);
		}
	}

	function amProfil(methode: string, id: string, inhalt: unknown): Antwort {
		const { felder } = profilVerlangen(id);
		switch (methode) {
			case 'PATCH': {
				const neue = schreibenPruefen(profilSchema.partial(), inhalt);
				return { status: 200, inhalt: speichern(id, { ...felder, ...neue }) };
			}
			case 'DELETE':
				schreibenPruefen(z.object({}), inhalt);
				profile.delete(id);
				return { status: 204 };
			default:
				throw nichtGefunden(methode, id);
		}
	}

	async function beantworten({ methode, pfad, token, inhalt }: Anfrage): Promise<Antwort> {
		if (methode === 'POST' && pfad === '/v1/auth/login') return anmelden(inhalt);
		if (methode === 'POST' && pfad === '/v2/auth/refresh-token') return erneuern(token, inhalt);
		if (uhr() >= (ablaufzeiten.get(token ?? '') ?? -Infinity)) throw abgelehnt();
		if (methode === 'GET' && pfad === '/v1/devices') {
			return { status: 200, inhalt: [geraetZeigen()] };
		}
		const geraetepfad = `/v2/solo/devices/${GERAET_ID}`;
		if (!pfad.startsWith(geraetepfad)) throw nichtGefunden(methode, pfad);
		return amGeraet(methode, pfad.slice(geraetepfad.length), inhalt);
	}

	function umschalten(welcher: Schalter, an: boolean): void {
		schalter[welcher] = an;
		if (welcher === 'login-ungueltig' && an) {
			ablaufzeiten.clear();
			refreshTokens.clear();
		}
		if (welcher === 'synced-bleibt-false' && !an) {
			for (const profil of profile.values()) profil.bleibtUnsynchron = false;
		}
	}

	function inDerFellowApp(id: string): Felder {
		const { felder } = profilVerlangen(id);
		if (felder.folder !== EIGENER_ORDNER) throw new Ablehnung(400, [`${id} is not editable`]);
		settingsVersion += 1;
		return felder;
	}

	function amDisplayWechseln(profilId: string): void {
		wechseln(profilId, verzoegerung.display);
	}

	function steuern(befehl: Steuerungsbefehl): void {
		if ('schalter' in befehl) return umschalten(befehl.schalter, befehl.an);
		switch (befehl.ereignis) {
			case 'token-ablaufen':
				for (const token of ablaufzeiten.keys()) ablaufzeiten.set(token, -Infinity);
				return;
			case 'am-display-waehlen':
				return amDisplayWechseln(befehl.profilId);
			case 'fellow-app-aendern': {
				const felder = inDerFellowApp(befehl.profilId);
				speichern(befehl.profilId, { ...felder, dose: felder.dose === 18 ? 19 : 18 });
				return;
			}
			case 'fellow-app-loeschen':
				inDerFellowApp(befehl.profilId);
				profile.delete(befehl.profilId);
				return;
			default:
				befehl satisfies never;
		}
	}

	function steuerungsstand(): Steuerungsstand {
		const aktives = aktivesProfil();
		return steuerungsstandSchema.parse({
			schalter,
			profile: [...profile].map(([id, { felder }]) => ({
				id,
				name: felder.title,
				notizen: felder.notes,
				dosis: felder.dose,
				synced: profilZeigen(id).synced,
				aktiv: id === aktives,
				aenderbar: felder.folder === EIGENER_ORDNER
			}))
		});
	}

	return { beantworten, amDisplayWechseln, steuern, steuerungsstand };
}

function abgelehnt(): Ablehnung {
	return new Ablehnung(401, ['Unauthorized']);
}

function nichtGefunden(methode: string, pfad: string): Ablehnung {
	return new Ablehnung(404, [`Cannot ${methode} ${pfad}`]);
}
