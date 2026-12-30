import { simulierteFellowLesen } from '#lib/server/environment.ts';
import {
	steuerungsstandSchema,
	type Steuerungsbefehl,
	type Steuerungsstand
} from '../simulierte-fellow/steuerung';

const GEDULD = 3000;

export type Fellowstand =
	| { status: 'host-fehlt' }
	| { status: 'keine-simulierte' }
	| ({ status: 'da' } & Steuerungsstand);

export async function fellowstandLesen(vorher?: Steuerungsbefehl): Promise<Fellowstand> {
	const adresse = simulierteFellowLesen();
	if (adresse === null) return { status: 'host-fehlt' };
	const rufen = (init?: RequestInit) =>
		fetch(`${adresse}/steuerung`, {
			...init,
			redirect: 'error',
			signal: AbortSignal.timeout(GEDULD)
		});
	try {
		if (vorher) {
			await rufen({
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(vorher)
			});
		}
		const antwort = await rufen();
		return { status: 'da', ...steuerungsstandSchema.parse(await antwort.json()) };
	} catch {
		return { status: 'keine-simulierte' };
	}
}
