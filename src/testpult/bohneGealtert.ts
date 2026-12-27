import { TAG } from '#lib/dauer.ts';
import { speichern } from '#lib/server/bohnenkatalog/index.ts';
import {
	bestellen,
	mahlgradEintragen,
	packungOeffnen,
	packungSpeichern,
	shotEintragen
} from '#lib/server/rezeptbuch/index.ts';

const UEBLICH = 12;
const ZU_SCHNELL = 8.5;

export function gealterteBohneAnlegen(jetzt: Date): void {
	const vorTagen = (tage: number) => new Date(jetzt.getTime() - tage * TAG);
	const { bohneId, packungId: vorige } = nordlichtKaufen(vorTagen(62));
	packungOeffnen({ packungId: vorige, jetzt: vorTagen(60) });
	const packungId = packungSpeichern({
		bohneId,
		roestdatum: roestdatumBeimKauf(vorTagen(30)),
		jetzt: vorTagen(30)
	});

	const bestellt = (kuerzel: string, tage: number, rezeptversionId?: number) => {
		const wahl = { kuerzel, bohneId, getraenk: 'milchgetraenk', rezeptversionId } as const;
		const versuch = bestellen({ ...wahl, jetzt: vorTagen(tage) });
		if (versuch.ergebnis !== 'bestellt') throw new Error(`Es kam ${versuch.ergebnis}`);
		return versuch.bestellung;
	};
	const eintragen = (
		kuerzel: string,
		rezeptversionId: number,
		mahlgrad: number,
		tage: number,
		packungId: number
	) => {
		const eingabe = { rezeptversionId, packungId, vorschlagId: null, kuerzel, mahlgrad };
		return mahlgradEintragen({ ...eingabe, quelle: 'app', jetzt: vorTagen(tage) });
	};
	const trinken = (
		rezeptversionId: number,
		mahlgrad: number,
		laufzeit: number,
		tage: number,
		bestellungId: number | null = null
	) =>
		shotEintragen({
			id: `bohne-gealtert-${tage}`,
			rezeptversionId,
			packungId,
			bestellungId,
			zeitpunkt: vorTagen(tage),
			mahlgrad,
			dosis: 18,
			ertrag: 36,
			laufzeit,
			sekundenDisplay: laufzeit + 8,
			werteVon: 'hand',
			kurve: null,
			quelle: 'app',
			jetzt: vorTagen(tage)
		});

	const { rezeptversionId: giangsErste } = bestellt('G', 60);
	eintragen('G', giangsErste, 23, 60, vorige);
	eintragen('G', giangsErste, 22, 56, vorige);
	eintragen('G', giangsErste, 21.5, 48, vorige);
	eintragen('G', giangsErste, 21, 38, vorige);
	packungOeffnen({
		packungId,
		andere: [{ packungId: vorige, istLeer: true }],
		jetzt: vorTagen(25)
	});

	const giangs = bestellt('G', 25);
	trinken(giangs.rezeptversionId, 21, UEBLICH, 24, giangs.id);

	const { rezeptversionId: erste } = bestellt('H', 23);
	const eigene = eintragen('H', erste, 24, 23, packungId);
	if (eigene.ergebnis !== 'nur-dieses-rezept') throw new Error(`Es kam ${eigene.ergebnis}`);
	const helenas = bestellt('H', 23, eigene.rezeptversionId);
	trinken(helenas.rezeptversionId, 24, UEBLICH, 22, helenas.id);

	trinken(giangs.rezeptversionId, 21, ZU_SCHNELL, 2);
	trinken(helenas.rezeptversionId, 24, ZU_SCHNELL, 1);
}

function roestdatumBeimKauf(jetzt: Date): string {
	return new Date(jetzt.getTime() - 5 * TAG).toISOString().slice(0, 10);
}

function nordlichtKaufen(jetzt: Date) {
	const versuch = speichern({
		angaben: {
			name: 'Nordlicht',
			roesterei: 'Kutterkaffee',
			roestgrad: 'mittel',
			herkunft: ['BR', 'ET'],
			geschmackswoerter: ['Kakao', 'Haselnuss', 'Kirsche'],
			pastellfarbe: 'himmel'
		},
		roestdatum: roestdatumBeimKauf(jetzt),
		quelle: 'app',
		jetzt
	});
	if (versuch.ergebnis !== 'gespeichert' || versuch.packungId === undefined) {
		throw new Error('Nordlicht steht schon im Regal');
	}
	return { bohneId: versuch.bohneId, packungId: versuch.packungId };
}
