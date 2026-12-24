import { haushaltspasswortLesen } from '../umgebung';
import { gleich } from './vergleich';

const VERSUCHE = 5;
const PAUSE = 60 * 1000;

let versuche = 0;
let gesperrtBis = 0;

export function passwortPruefen(eingabe: string, jetzt: number): 'richtig' | 'falsch' | 'gesperrt' {
	if (jetzt < gesperrtBis) return 'gesperrt';

	versuche += 1;
	if (gleich(eingabe, haushaltspasswortLesen())) {
		versuche = 0;
		return 'richtig';
	}
	if (versuche < VERSUCHE) return 'falsch';

	versuche = 0;
	gesperrtBis = jetzt + PAUSE;
	return 'gesperrt';
}
