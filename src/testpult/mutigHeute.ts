import { STUNDE } from '#lib/dauer.ts';
import {
	bestellungBeenden,
	rezept,
	tippAblegen,
	tippAnnehmen
} from '#lib/server/rezeptbuch/index.ts';
import { kirunaTrinken } from './kirunaTrinken';

type Vorschlag = Omit<Parameters<typeof tippAblegen>[0], 'kuerzel' | 'bohneId' | 'getraenk'>;

export function mutigHeuteAnlegen(jetzt: Date): void {
	const vor = (stunden: number) => new Date(jetzt.getTime() - stunden * STUNDE);
	const { giangs, helenas: helenasErste, bestellt, trinken } = kirunaTrinken(jetzt);
	const { bohneId } = giangs;
	const vorschlagen = (kuerzel: string, getraenk: typeof giangs.getraenk, mutig: Vorschlag) => {
		const { ergebnis } = tippAblegen({ kuerzel, bohneId, getraenk, ...mutig });
		if (ergebnis !== 'gespeichert') throw new Error(`Es kam ${ergebnis}`);
	};

	vorschlagen(helenasErste.kuerzel, helenasErste.getraenk, {
		temperatur: 92,
		druckverlauf: { vorbruehen: null, stufen: [{ druck: 6, dauer: 60 }], abfall: null },
		mahlgrad: 15,
		begruendung:
			'Sechs bar durchgehend. Das macht ihn weich und süß, kann aber etwas flach werden.',
		entdecker: { erwarteteLaufzeit: 25 },
		jetzt: vor(20)
	});
	const helenas = { kuerzel: helenasErste.kuerzel, bohneId, getraenk: helenasErste.getraenk };
	const kennung = rezept(helenas, vor(20))?.entdecker?.kennung ?? '';
	const angenommener = tippAnnehmen({ ...helenas, kennung, jetzt: vor(20) });
	if (angenommener.ergebnis !== 'angenommen') throw new Error('Der Vorschlag war überholt');
	const { rezeptversionId } = angenommener;
	trinken(bestellt(helenas.kuerzel, helenas.getraenk, 19, rezeptversionId), 19, { laufzeit: 14 });

	const { id: bestellungId } = bestellt('G', 'espresso', 3);
	bestellungBeenden({ bestellungId, jetzt: vor(3) });
	vorschlagen('G', 'espresso', {
		verhaeltnis: 5,
		druckverlauf: { vorbruehen: null, stufen: [{ druck: 8, dauer: 60 }], abfall: null },
		mahlgrad: 26,
		begruendung: 'Ein Allongé: lang, klar und fruchtig, fast wie Filterkaffee.',
		entdecker: { erwarteteLaufzeit: 25 },
		jetzt: vor(1)
	});
	vorschlagen('G', 'milchgetraenk', {
		dosis: 17,
		verhaeltnis: 3,
		temperatur: 93,
		druckverlauf: { vorbruehen: null, stufen: [{ druck: 6, dauer: 40 }], abfall: null },
		mahlgrad: 22,
		begruendung:
			'Ein Turbo: viel gröber und viel schneller. Er wird leicht und süß, in viel Milch geht er aber unter.',
		entdecker: { erwarteteLaufzeit: 12 },
		jetzt: vor(1)
	});
}
