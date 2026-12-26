import { speichern } from '#lib/server/bohnenkatalog/index.ts';
import {
	bestellen,
	dosisAendern,
	mahlgradEintragen,
	packungOeffnen,
	rezeptversion,
	shotAendern,
	shotEintragen,
	urteilen
} from '#lib/server/rezeptbuch/index.ts';
import { kurveZuschneiden } from '#lib/shot/kurve.ts';
import bohnenAbgewogen from '#lib/waage/kurven/shot-2026-12-24T09-02-45.json';
import normal from '#lib/waage/kurven/shot-2026-12-24T09-19-27.json';
import schneller from '#lib/waage/kurven/shot-2026-12-24T09-28-44.json';
import zuGrob from '#lib/waage/kurven/shot-2026-12-24T09-36-50.json';
import { erkennen, type Messpunkt } from '#lib/waage/erkennung.ts';
import { kurveSchema } from '../simulierte-waage/kurvendatei';

type Werte = Partial<Parameters<typeof shotEintragen>[0]>;

const MINUTE = 60 * 1000;
const TAG = 24 * 60 * MINUTE;
const ERSTER_TAG = 14;
const MAHLGRAD = 16;
const OHNE_WERTE: Werte = { ertrag: null, laufzeit: null, werteVon: 'hand', kurve: null };
const NACHMITTAGS = [12, 8, 5];

export function alltagAnlegen(jetzt: Date): void {
	const vor = (tage: number, minuten = 0) =>
		new Date(jetzt.getTime() - tage * TAG - minuten * MINUTE);
	const { bohneId, packungId } = kirunaKaufen(vor(ERSTER_TAG + 2));
	packungOeffnen({ packungId, jetzt: vor(ERSTER_TAG, 60) });

	const rezeptAnfangen = (
		kuerzel: string,
		getraenk: 'flat-white' | 'cappuccino' | 'espresso',
		am: Date
	) => {
		const versuch = bestellen({ kuerzel, bohneId, getraenk, jetzt: am });
		if (versuch.ergebnis !== 'bestellt') throw new Error(`Es kam ${versuch.ergebnis}`);
		const { id: bestellungId, rezeptversionId } = versuch.bestellung;
		return { bestellungId, rezeptversionId };
	};
	const trinken = (rezeptversionId: number, zeitpunkt: Date, werte: Werte) => {
		const id = `alltag-${jetzt.getTime() - zeitpunkt.getTime()}`;
		shotEintragen({
			id,
			rezeptversionId,
			packungId,
			bestellungId: null,
			zeitpunkt,
			mahlgrad: MAHLGRAD,
			dosis: rezeptversion(rezeptversionId)?.dosis ?? 0,
			ertrag: null,
			laufzeit: null,
			sekundenDisplay: null,
			werteVon: 'waage',
			kurve: null,
			quelle: 'app',
			jetzt: zeitpunkt,
			...werte
		});
		return id;
	};
	const neueDosis = (rezeptversionId: number, dosis: number, am: Date) => {
		const ergebnis = dosisAendern({ rezeptversionId, dosis, jetzt: am });
		if (!('rezeptversionId' in ergebnis)) throw new Error(`Es kam ${ergebnis.ergebnis}`);
		return ergebnis.rezeptversionId;
	};

	const flatWhite = rezeptAnfangen('G', 'flat-white', vor(ERSTER_TAG, 5));
	mahlgradEintragen({
		rezeptversionId: flatWhite.rezeptversionId,
		packungId,
		vorschlagId: null,
		kuerzel: 'G',
		mahlgrad: MAHLGRAD,
		quelle: 'app',
		jetzt: vor(ERSTER_TAG, 4)
	});
	trinken(flatWhite.rezeptversionId, vor(ERSTER_TAG), {
		...aufnahme(normal),
		bestellungId: flatWhite.bestellungId
	});
	const cappuccino = rezeptAnfangen('H', 'cappuccino', vor(ERSTER_TAG - 1, 44));
	trinken(cappuccino.rezeptversionId, vor(ERSTER_TAG - 1, 40), {
		...aufnahme(normal),
		bestellungId: cappuccino.bestellungId
	});
	const espresso = rezeptAnfangen('G', 'espresso', vor(NACHMITTAGS[0] ?? 0, 304));
	let vonHelena = cappuccino.rezeptversionId;

	for (let tag = ERSTER_TAG - 1; tag >= 1; tag--) {
		const ueblich = aufnahme(tag % 3 === 0 ? schneller : normal);
		if (NACHMITTAGS.includes(tag)) {
			const bestellungId = tag === NACHMITTAGS[0] ? espresso.bestellungId : null;
			trinken(espresso.rezeptversionId, vor(tag, 300), { ...ueblich, bestellungId });
		}
		if (tag < ERSTER_TAG - 1) {
			if (tag === 7) vonHelena = neueDosis(vonHelena, 18.5, vor(tag, 45));
			const vonHand = { ...OHNE_WERTE, ertrag: 36, sekundenDisplay: 28 };
			const id = trinken(vonHelena, vor(tag, 40), tag === 3 ? vonHand : ueblich);
			if (tag === 7) {
				urteilen({ shotId: id, urteil: 'besser', quelle: 'app', jetzt: vor(tag, 20) });
			}
			if (tag === 6) shotAendern({ id, verunglueckt: true, jetzt: vor(tag, 20) });
		}
		if (tag === 4) {
			const abgewogen = { ...OHNE_WERTE, ertrag: 17, kurve: kurveVon(bohnenAbgewogen).kurve };
			const id = trinken(flatWhite.rezeptversionId, vor(tag, 8), abgewogen);
			shotAendern({ id, keinShot: true, jetzt: vor(tag, 7) });
		}
		const vonGiang = tag === 9 ? aufnahme(zuGrob) : tag === 2 ? OHNE_WERTE : ueblich;
		trinken(flatWhite.rezeptversionId, vor(tag), vonGiang);
	}

	const versuch = neueDosis(flatWhite.rezeptversionId, 17.5, vor(0, 5));
	trinken(vonHelena, vor(0, 3), aufnahme(normal));
	trinken(versuch, jetzt, aufnahme(schneller));
}

export function kirunaKaufen(jetzt: Date) {
	const versuch = speichern({
		angaben: {
			name: 'Kiruna',
			roesterei: 'Fjordlabor',
			roestgrad: 'hell',
			herkunft: ['KE'],
			geschmackswoerter: ['Jasmin', 'Pfirsich', 'Honig'],
			pastellfarbe: 'rosa'
		},
		roestdatum: new Date(jetzt.getTime() - 5 * TAG).toISOString().slice(0, 10),
		quelle: 'app',
		jetzt
	});
	if (versuch.ergebnis !== 'gespeichert' || versuch.packungId === undefined) {
		throw new Error('Kiruna steht schon im Regal');
	}
	return { bohneId: versuch.bohneId, packungId: versuch.packungId };
}

function aufnahme(datei: unknown): Werte {
	const { fertig, kurve } = kurveVon(datei);
	if (!fertig) throw new Error('In dieser Aufnahme ist kein Shot');
	return { ertrag: fertig.ertrag, laufzeit: fertig.laufzeit, kurve };
}

function kurveVon(datei: unknown) {
	const { punkte: alle, zielmenge } = kurveSchema.parse(datei);
	const punkte = alle.map(([ms, gramm]): Messpunkt => [ms, gramm]);
	const fertig = erkennen(punkte, zielmenge).find((ereignis) => ereignis.art === 'fertig');
	return { fertig, kurve: kurveZuschneiden(punkte, fertig?.beginn ?? 0) };
}
