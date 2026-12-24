import { FellowFehler } from './fellowFehler.ts';

export function mitFrist<Ergebnis>(
	dauer: number,
	arbeit: (signal: AbortSignal) => Promise<Ergebnis>
): Promise<Ergebnis> {
	return new Promise((liefern, ablehnen) => {
		const abbruch = new AbortController();
		const wecker = setTimeout(() => {
			const fehler = new FellowFehler('stoerung', `Nach ${dauer / 1000} s ohne Erfolg abgebrochen`);
			abbruch.abort(fehler);
			ablehnen(fehler);
		}, dauer);
		void arbeit(abbruch.signal)
			.then(liefern, ablehnen)
			.finally(() => clearTimeout(wecker));
	});
}
