import { STUNDE } from '#lib/dauer.ts';
import {
	bestellen,
	dosisAendern,
	mahlgradEintragen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	reglerSetzen,
	rezeptversion,
	shotEintragen,
	urteilen,
	type Getraenk
} from '#lib/server/rezeptbuch/index.ts';
import { kirunaKaufen } from './alltag';

const SHOTS = 500;
const JE_PACKUNG = 50;
const STUNDEN_JE_SHOT = 8.5;
const JUENGSTER_VOR = 2;
const MAHLGRAD = 16;
const SEKUNDEN_JE_GRAMM = 1 / 3;
const NEUE_DOSEN = new Map([
	[125, 17.5],
	[274, 18.5]
]);
const WARTENDE_DOSIS = 19;

export function langenVerlaufAnlegen(jetzt: Date): void {
	const vor = (stunden: number) => new Date(jetzt.getTime() - stunden * STUNDE);
	const stundenVor = (stelle: number) => (SHOTS - 1 - stelle) * STUNDEN_JE_SHOT + JUENGSTER_VOR;
	const beginn = stundenVor(0) + 3;
	const kiruna = kirunaKaufen(vor(beginn));
	const { bohneId } = kiruna;
	let { packungId } = kiruna;
	packungOeffnen({ packungId, jetzt: vor(beginn - 1) });

	const rezeptAnfangen = (kuerzel: string, getraenk: Getraenk, uebernehmen?: number) => {
		const versuch = bestellen({ kuerzel, bohneId, getraenk, uebernehmen, jetzt: vor(beginn - 2) });
		if (versuch.ergebnis !== 'bestellt') throw new Error(`Es kam ${versuch.ergebnis}`);
		return versuch.bestellung;
	};
	const neueDosis = (rezeptversionId: number, dosis: number, am: Date) => {
		const ergebnis = dosisAendern({ rezeptversionId, dosis, jetzt: am });
		if (!('rezeptversionId' in ergebnis)) throw new Error(`Es kam ${ergebnis.ergebnis}`);
		return ergebnis.rezeptversionId;
	};
	const espresso = rezeptAnfangen('G', 'espresso').rezeptversionId;
	const giangs = rezeptAnfangen('G', 'milchgetraenk');
	const helenas = rezeptAnfangen('H', 'milchgetraenk', giangs.id).rezeptversionId;
	let beste = giangs.rezeptversionId;
	mahlgradEintragen({
		rezeptversionId: beste,
		packungId,
		vorschlagId: null,
		kuerzel: 'G',
		mahlgrad: MAHLGRAD,
		quelle: 'app',
		jetzt: vor(beginn - 2)
	});

	for (let stelle = 0; stelle < SHOTS; stelle++) {
		const am = vor(stundenVor(stelle));
		if (stelle > 0 && stelle % JE_PACKUNG === 0) {
			const davor = vor(stundenVor(stelle) + 1);
			packungLeer({ packungId, jetzt: davor });
			packungId = packungSpeichern({ bohneId, jetzt: davor });
			packungOeffnen({ packungId, jetzt: davor });
		}
		const dosis = NEUE_DOSEN.get(stelle);
		if (dosis) beste = neueDosis(beste, dosis, vor(stundenVor(stelle) + 1));
		const rezeptversionId = stelle % 8 === 7 ? espresso : stelle % 4 === 3 ? helenas : beste;
		const getrunkene = rezeptversion(rezeptversionId);
		if (!getrunkene) throw new Error(`Die Rezeptversion ${rezeptversionId} fehlt`);
		const { ertrag } = getrunkene;
		const shotId = `lang-${stelle}`;
		shotEintragen({
			id: shotId,
			rezeptversionId,
			packungId,
			bestellungId: null,
			zeitpunkt: am,
			mahlgrad: MAHLGRAD,
			dosis: getrunkene.dosis,
			ertrag,
			laufzeit: ertrag * SEKUNDEN_JE_GRAMM,
			sekundenDisplay: null,
			werteVon: 'waage',
			kurve: null,
			quelle: 'app',
			jetzt: am
		});
		if (dosis) urteilen({ shotId, urteil: 'besser', quelle: 'app', jetzt: am });
		const regler = { staerke: (stelle % 5) - 2, geschmack: (stelle % 3) - 1 };
		const ergebnis = reglerSetzen({ shotId, ...regler, jetzt: am });
		if (ergebnis !== 'gespeichert') throw new Error(`Die Regler von ${shotId} sind geschlossen`);
	}
	neueDosis(beste, WARTENDE_DOSIS, vor(1));
}
