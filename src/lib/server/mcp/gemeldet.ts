import { melden } from '../meldung';

export function gemeldet<Eingaben extends unknown[], Ergebnis>(
	aufgabe: (...eingaben: Eingaben) => Ergebnis | Promise<Ergebnis>
): (...eingaben: Eingaben) => Promise<Ergebnis> {
	return async (...eingaben) => {
		try {
			return await aufgabe(...eingaben);
		} catch (fehler) {
			console.error(fehler);
			melden(fehler, { ort: '/mcp' });
			throw fehler;
		}
	};
}
