import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { anfangsprofile, profilSchema, type Felder } from './profile.ts';

export type Tempo = 'sofort' | 'gemessen';

const GERAET_ID = 'FS_SIMULIERT';
const ERSTE_VERSION = 1_766_000_000;
const VERZOEGERUNGEN: Record<Tempo, { synced: number; umschalten: number; display: number }> = {
	sofort: { synced: 0, umschalten: 0, display: 0 },
	gemessen: { synced: 1000, umschalten: 2000, display: 3500 }
};

const loginSchema = z.object({ email: z.string().min(1), password: z.string().min(1) });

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

interface Antwort {
	status: number;
	inhalt?: unknown;
}

export function fellowErzeugen({ tempo, uhr }: { tempo: Tempo; uhr: () => number }) {
	const verzoegerung = VERZOEGERUNGEN[tempo];
	const tokens = new Set<string>();
	const profile = new Map(
		anfangsprofile(ERSTE_VERSION).map(([id, felder]) => [id, { felder, geschriebenUm: -Infinity }])
	);
	const wechsel = [{ profilId: 'werk-1', sichtbarAb: -Infinity }];
	let settingsVersion = ERSTE_VERSION;

	function aktivesProfil(): string | null {
		const id = wechsel.findLast(({ sichtbarAb }) => sichtbarAb <= uhr())?.profilId;
		if (id !== undefined && profile.has(id)) return id;
		return [...profile].find(([, { felder }]) => felder.isDefaultProfile)?.[0] ?? null;
	}

	function profilZeigen(id: string) {
		const { felder, geschriebenUm } = profilVerlangen(id);
		return { ...felder, id, synced: uhr() - geschriebenUm >= verzoegerung.synced };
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
		profile.set(id, { felder: { ...felder, settingsVersion }, geschriebenUm: uhr() });
		return profilZeigen(id);
	}

	function wechseln(profilId: string, dauer: number): void {
		profilVerlangen(profilId);
		wechsel.push({ profilId, sichtbarAb: uhr() + dauer });
	}

	function anmelden(inhalt: unknown): Antwort {
		if (!loginSchema.safeParse(inhalt).success) throw new Ablehnung(401, ['Unauthorized']);
		const accessToken = randomUUID();
		tokens.add(accessToken);
		return { status: 201, inhalt: { accessToken, refreshToken: randomUUID() } };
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
		if (token === undefined || !tokens.has(token)) throw new Ablehnung(401, ['Unauthorized']);
		if (methode === 'GET' && pfad === '/v1/devices') {
			return { status: 200, inhalt: [geraetZeigen()] };
		}
		const geraetepfad = `/v2/solo/devices/${GERAET_ID}`;
		if (!pfad.startsWith(geraetepfad)) throw nichtGefunden(methode, pfad);
		return amGeraet(methode, pfad.slice(geraetepfad.length), inhalt);
	}

	return {
		beantworten,
		amDisplayWechseln: (profilId: string) => wechseln(profilId, verzoegerung.display)
	};
}

function nichtGefunden(methode: string, pfad: string): Ablehnung {
	return new Ablehnung(404, [`Cannot ${methode} ${pfad}`]);
}
