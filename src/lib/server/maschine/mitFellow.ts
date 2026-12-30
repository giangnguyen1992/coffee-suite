import { reportOnce } from '../reporting';
import { readFellowCredentials } from '../environment';
import { fellowVerbinden, type Fellow, type Schreibwache, type Sitzungsspeicher } from './fellow';
import { FellowFehler } from './fellowFehler';
import { mitFrist } from './frist';

export type Fellowproblem = { ergebnis: 'login-ungueltig' | 'nicht-erreichbar' };

const GEDULD = 10_000;

const speicherJeHost = new Map<string, Sitzungsspeicher>();

export async function mitFellow<Ergebnis>(
	host: string,
	arbeit: (fellow: Fellow) => Promise<Ergebnis>,
	schreibwache?: Schreibwache
): Promise<Ergebnis | Fellowproblem> {
	const { email, password } = readFellowCredentials();
	const zugang = { email, passwort: password };
	const speicher = speicherVon(host);
	try {
		return await mitFrist(GEDULD, async (signal) =>
			arbeit(await fellowVerbinden({ host, zugang, speicher, signal, schreibwache }))
		);
	} catch (fehler) {
		if (!(fehler instanceof FellowFehler)) throw fehler;
		switch (fehler.art) {
			case 'login-ungueltig':
				return { ergebnis: 'login-ungueltig' };
			case 'unerwartet':
				reportOnce(fehler, { location: 'maschine' }, Date.now());
				return { ergebnis: 'nicht-erreichbar' };
			case 'stoerung':
				return { ergebnis: 'nicht-erreichbar' };
			default:
				return fehler.art satisfies never;
		}
	}
}

function speicherVon(host: string): Sitzungsspeicher {
	const speicher = speicherJeHost.get(host) ?? {};
	speicherJeHost.set(host, speicher);
	return speicher;
}
