import { isHttpError } from '@sveltejs/kit';
import { version } from '$app/env';
import { FEHLERLAENGE } from './fehlerlaenge.ts';
import { browserfehler } from './meldung.remote.ts';

const geschickt = new Set<string>();

export function browserfehlerSchicken(fehler: unknown): void {
	if (isHttpError(fehler)) return;
	const istFehler = fehler instanceof Error;
	const meldung = {
		kind: kuerzen(istFehler ? fehler.name : 'Error'),
		text: kuerzen(istFehler ? fehler.message : String(fehler)),
		stack: kuerzen((istFehler && fehler.stack) || ''),
		path: kuerzen(location.pathname),
		version
	};
	const kennung = JSON.stringify([meldung.kind, meldung.text, meldung.stack]);
	if (geschickt.has(kennung)) return;
	geschickt.add(kennung);
	browserfehler(meldung).catch(() => {});
}

function kuerzen(text: string): string {
	return text.slice(0, FEHLERLAENGE);
}
