import { einmalMelden } from '../meldung';
import { haushaltspasswortLesen } from '../umgebung';
import { gleich } from './vergleich';

const VERSUCHE = 5;
const MINUTE = 60 * 1000;
const PAUSEN = [1 * MINUTE, 2 * MINUTE, 4 * MINUTE, 8 * MINUTE];
const LAENGSTE_PAUSE = 15 * MINUTE;
const TAG = 24 * 60 * MINUTE;

type Ergebnis =
	| { urteil: 'richtig' }
	| { urteil: 'falsch' }
	| { urteil: 'gesperrt'; minuten: number };

let versuche = 0;
let sperren = 0;
let gesperrtBis = 0;

export function passwortPruefen(eingabe: string, jetzt: number): Ergebnis {
	if (jetzt < gesperrtBis) return gesperrt(jetzt);
	if (jetzt - gesperrtBis >= TAG) sperren = 0;

	versuche += 1;
	if (gleich(eingabe, haushaltspasswortLesen())) {
		versuche = 0;
		sperren = 0;
		return { urteil: 'richtig' };
	}
	if (versuche < VERSUCHE) return { urteil: 'falsch' };

	if (sperren === 0) {
		const fehler = new Error('Fünf falsche Eingaben, die Passwortseite macht Pause');
		einmalMelden(fehler, { ort: '/passwort' }, jetzt);
	}
	versuche = 0;
	gesperrtBis = jetzt + (PAUSEN[sperren] ?? LAENGSTE_PAUSE);
	sperren += 1;
	return gesperrt(jetzt);
}

function gesperrt(jetzt: number): Ergebnis {
	return { urteil: 'gesperrt', minuten: Math.ceil((gesperrtBis - jetzt) / MINUTE) };
}
