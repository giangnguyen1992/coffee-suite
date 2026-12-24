import { simulierteFellowStarten } from '../simulierte-fellow/index.ts';
import { fellowPruefen } from './pruefen.ts';
import { zugangLesen } from './zugang.ts';
import { hindernisFinden, zustimmen, type Terminal } from './zustimmung.ts';

const ERFUNDEN = { email: 'abgleich@example.invalid', passwort: 'erfunden' };

export async function abgleichen({
	argumente,
	echteAdresse,
	ordner,
	terminal,
	umgebung,
	abbruch
}: {
	argumente: readonly string[];
	echteAdresse: string;
	ordner: string;
	terminal: Terminal;
	umgebung: Readonly<Record<string, string | undefined>>;
	abbruch: AbortSignal;
}): Promise<boolean> {
	const { zeigen } = terminal;
	if (argumente.length === 0) return gegenSimuliertePruefen(zeigen, abbruch);
	if (argumente.join(' ') !== '--echt') {
		zeigen('Es gibt nur „pnpm abgleich“ und „pnpm abgleich --echt“.');
		return false;
	}

	const hindernis = hindernisFinden(terminal, umgebung);
	if (hindernis !== null) {
		zeigen(`Gegen die echte Fellow startet den Abgleich nur ein Mensch am Terminal: ${hindernis}`);
		return false;
	}
	if (!(await zustimmen(terminal))) {
		zeigen('Du hast nicht zugestimmt, es ist nichts passiert.');
		return false;
	}
	const gelesen = zugangLesen(ordner);
	if ('problem' in gelesen) {
		zeigen(gelesen.problem);
		return false;
	}
	return fellowPruefen({ host: echteAdresse, zugang: gelesen.zugang, zeigen, abbruch });
}

async function gegenSimuliertePruefen(
	zeigen: Terminal['zeigen'],
	abbruch: AbortSignal
): Promise<boolean> {
	const fellow = await simulierteFellowStarten({ port: 0, tempo: 'gemessen', uhr: Date.now });
	try {
		zeigen('Abgleich gegen die simulierte Fellow');
		return await fellowPruefen({ host: fellow.adresse, zugang: ERFUNDEN, zeigen, abbruch });
	} finally {
		await fellow.beenden();
	}
}
