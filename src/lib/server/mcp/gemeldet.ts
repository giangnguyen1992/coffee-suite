import { einmalMelden } from '../reporting';

export function gemeldet<Eingaben extends unknown[], Ergebnis>(
	aufgabe: (...eingaben: Eingaben) => Ergebnis | Promise<Ergebnis>
): (...eingaben: Eingaben) => Promise<Ergebnis> {
	return async (...eingaben) => {
		try {
			return await aufgabe(...eingaben);
		} catch (fehler) {
			einmalMelden(fehler, { ort: '/mcp' }, Date.now());
			throw fehler;
		}
	};
}
