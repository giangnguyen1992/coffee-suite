import { datenbank } from '../datenbank';

export function ganzOderGarNicht<Ergebnis extends { ergebnis: string }>(
	ausfuehren: () => Ergebnis
): Ergebnis {
	const abbruch = new Error('Abgelehnt, deshalb ist nichts gespeichert');
	const abgelehntes: { ergebnis?: Ergebnis } = {};
	try {
		return datenbank()
			.transaction(() => {
				const ergebnis = ausfuehren();
				if (ergebnis.ergebnis === 'gespeichert') return ergebnis;
				abgelehntes.ergebnis = ergebnis;
				throw abbruch;
			})
			.immediate();
	} catch (fehler) {
		if (fehler !== abbruch || !abgelehntes.ergebnis) throw fehler;
		return abgelehntes.ergebnis;
	}
}
