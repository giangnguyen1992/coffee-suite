import { vi } from 'vite-plus/test';
import { GRUNDPROFIL } from './profile';

export const GERAET = '/v2/solo/devices/FS_SIMULIERT';

export const PROFIL = { ...GRUNDPROFIL, title: 'Probe', folder: 'custom' };

export async function ansprechen(adresse: string) {
	let token: string | undefined;
	async function senden(methode: string, pfad: string, inhalt?: unknown) {
		const antwort = await fetch(`${adresse}${pfad}`, {
			method: methode,
			headers: {
				'Content-Type': 'application/json',
				...(token !== undefined && { Authorization: `Bearer ${token}` })
			},
			body: JSON.stringify(inhalt)
		});
		const text = await antwort.text();
		return { status: antwort.status, inhalt: text === '' ? null : JSON.parse(text) };
	}
	const { inhalt } = await senden('POST', '/v1/auth/login', {
		email: 'a@b.invalid',
		password: 'x'
	});
	token = inhalt.accessToken;

	const geraet = async (): Promise<{ activeProfileId: string; settingsVersion: number }> =>
		(await senden('GET', GERAET)).inhalt;
	const profile = async (): Promise<({ id: string } & Record<string, unknown>)[]> =>
		(await senden('GET', `${GERAET}/profiles`)).inhalt;
	const anlegen = async (werte: object = {}): Promise<string> => {
		const settingsVersion = (await geraet()).settingsVersion + 1;
		const angelegt = { ...PROFIL, settingsVersion, ...werte };
		return (await senden('POST', `${GERAET}/profiles`, angelegt)).inhalt.id;
	};
	return { senden, geraet, profile, anlegen };
}

const echterWecker = setTimeout;
const echtesAbstellen = clearTimeout;
const SCHRITT = 100;
const RUHE_MS = 5;

let unterwegs = 0;

export function zeitStellen(): void {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
	const echtes = globalThis.fetch;
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (...anfrage) => {
		unterwegs += 1;
		try {
			const antwort = await echtes(...anfrage);
			return new Response((await antwort.text()) || null, antwort);
		} finally {
			unterwegs -= 1;
		}
	});
}

export async function imZeitraffer<Ergebnis>(lauf: Promise<Ergebnis>): Promise<Ergebnis> {
	let istFertig = false;
	const beendet = () => (istFertig = true);
	lauf.then(beendet, beendet);
	await anfragenAbwarten();
	while (!istFertig) await vorspulen(SCHRITT);
	return lauf;
}

export async function vorspulen(dauer: number): Promise<void> {
	for (let vergangen = 0; vergangen < dauer; vergangen += SCHRITT) {
		await vi.advanceTimersByTimeAsync(SCHRITT);
		await anfragenAbwarten();
	}
}

async function anfragenAbwarten(): Promise<void> {
	let istGenug = false;
	const wecker = echterWecker(() => (istGenug = true), RUHE_MS);
	for (let runde = 0; runde < 2 && !istGenug; runde = unterwegs > 0 ? 0 : runde + 1) {
		await new Promise((weiter) => setImmediate(weiter));
	}
	echtesAbstellen(wecker);
}
