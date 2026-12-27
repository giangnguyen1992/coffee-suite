import { STUNDE } from '#lib/dauer.ts';
import {
	bestellen,
	mahlgradEintragen,
	packungOeffnen,
	reglerSetzen,
	rezept,
	rezeptversion,
	shotEintragen,
	tippAnnehmen,
	type Getraenk
} from '#lib/server/rezeptbuch/index.ts';
import { kirunaKaufen } from './alltag';

type Messung = { ertrag?: number; laufzeit?: number; quelle?: 'claude' };

const MAHLGRAD = 16;
const SEKUNDEN_JE_GRAMM = 1 / 3;

export function kirunaTrinken(jetzt: Date) {
	const vor = (stunden: number) => new Date(jetzt.getTime() - stunden * STUNDE);
	const { bohneId, packungId } = kirunaKaufen(vor(8 * 24));
	packungOeffnen({ packungId, jetzt: vor(5 * 24) });

	const bestellt = (
		kuerzel: string,
		getraenk: Getraenk,
		stunden: number,
		rezeptversionId?: number
	) => {
		const wahl = { kuerzel, bohneId, getraenk, rezeptversionId };
		const versuch = bestellen({ ...wahl, jetzt: vor(stunden + 0.1) });
		if (versuch.ergebnis !== 'bestellt') throw new Error(`Es kam ${versuch.ergebnis}`);
		return versuch.bestellung;
	};
	const trinken = (
		{ id: bestellungId, rezeptversionId }: { id: number; rezeptversionId: number },
		stunden: number,
		gemessen: Messung = {}
	) => {
		const getrunkene = rezeptversion(rezeptversionId);
		if (!getrunkene?.mahlgrad) throw new Error(`Der Version ${rezeptversionId} fehlt ihr Mahlgrad`);
		const { kuerzel, getraenk, dosis, mahlgrad } = getrunkene;
		const { ertrag = getrunkene.ertrag, laufzeit = ertrag * SEKUNDEN_JE_GRAMM } = gemessen;
		const { quelle = 'app' } = gemessen;
		const shotId = `kiruna-${kuerzel}-${getraenk}-${stunden}`;
		shotEintragen({
			id: shotId,
			rezeptversionId,
			packungId,
			bestellungId,
			zeitpunkt: vor(stunden),
			mahlgrad,
			dosis,
			ertrag,
			laufzeit,
			sekundenDisplay: null,
			werteVon: 'waage',
			kurve: null,
			quelle,
			jetzt: vor(stunden)
		});
		return shotId;
	};
	const tippTrinken = (
		{ kuerzel, getraenk }: { kuerzel: string; getraenk: Getraenk },
		regler: { shotId: string; staerke: number | null; geschmack: number | null },
		stunden: number,
		gemessen?: Messung
	) => {
		const am = vor(stunden + 1);
		reglerSetzen({ ...regler, jetzt: am });
		const wahl = { kuerzel, bohneId, getraenk };
		const tipp = rezept(wahl, am)?.tipp;
		if (tipp?.art !== 'tipp') throw new Error(`Statt eines Tipps kam ${tipp?.art}`);
		const angenommen = tippAnnehmen({ ...wahl, kennung: tipp.kennung, jetzt: am });
		if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
		const bestellung = bestellt(kuerzel, getraenk, stunden, angenommen.rezeptversionId);
		return trinken(bestellung, stunden, gemessen);
	};

	const giangs = bestellt('G', 'milchgetraenk', 44);
	mahlgradEintragen({
		rezeptversionId: giangs.rezeptversionId,
		packungId,
		vorschlagId: null,
		kuerzel: 'G',
		mahlgrad: MAHLGRAD,
		quelle: 'app',
		jetzt: vor(44.05)
	});
	const giangsErster = trinken(giangs, 44);
	const helenas = bestellt('H', 'milchgetraenk', 43);
	const helenasErster = trinken(helenas, 43);
	const erster = { giangs: giangsErster, helenas: helenasErster };
	return { giangs, helenas, erster, bestellt, trinken, tippTrinken };
}
