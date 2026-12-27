import { speichern } from '#lib/server/bohnenkatalog/index.ts';
import {
	bestellen,
	mahlgradEintragen,
	mitrueckenBeantworten,
	packungOeffnen,
	packungSpeichern,
	rezept,
	shotEintragen
} from '#lib/server/rezeptbuch/index.ts';

type Angaben = Parameters<typeof speichern>[0]['angaben'];

const NORDLICHT: Angaben = {
	name: 'Nordlicht',
	roesterei: 'Kutterkaffee',
	roestgrad: 'mittel',
	herkunft: ['BR', 'ET'],
	geschmackswoerter: ['Kakao', 'Haselnuss', 'Kirsche'],
	pastellfarbe: 'himmel'
};
const KIRUNA: Angaben = {
	name: 'Kiruna',
	roesterei: 'Fjordlabor',
	roestgrad: 'hell',
	herkunft: ['KE'],
	geschmackswoerter: ['Jasmin', 'Pfirsich', 'Honig'],
	pastellfarbe: 'rosa'
};
const STUNDE = 60 * 60 * 1000;
const TAG = 24 * STUNDE;
const JUENGSTER = 14;
const GIANG = { kuerzel: 'G', getraenk: 'milchgetraenk' } as const;

export function neuePackungAnlegen(jetzt: Date): void {
	const vorTagen = (tage: number) => new Date(jetzt.getTime() - tage * TAG);

	const { bohneId, packungId: vorige } = kaufen(NORDLICHT, vorTagen(30));
	packungOeffnen({ packungId: vorige, jetzt: vorTagen(25) });
	einmahlenUndMitruecken(bohneId, vorige, vorTagen);

	const packungId = packungSpeichern({
		bohneId,
		roestdatum: tagVon(vorTagen(8)),
		jetzt: vorTagen(5)
	});
	kaufen(KIRUNA, vorTagen(3));
	packungOeffnen({
		packungId,
		andere: [{ packungId: vorige, istLeer: true }],
		jetzt: vorTagen(1)
	});
	bestellen({
		kuerzel: 'H',
		getraenk: 'milchgetraenk',
		bohneId,
		jetzt: new Date(jetzt.getTime() - 2 * STUNDE)
	});
}

function kurveMit(ertrag: number, laufzeit: number): [number, number][] {
	const [davor, versiegt, danach] = [10, 0.3, 6];
	return Array.from({ length: (davor + laufzeit + danach) * 10 }, (_, stelle) => {
		const anteil = Math.min(1, (stelle / 10 - davor) / (laufzeit + versiegt));
		return [stelle * 100, anteil < 0 ? 0 : Math.max(3, Math.round(ertrag * 10 * anteil))];
	});
}

const tagVon = (zeitpunkt: Date) => zeitpunkt.toISOString().slice(0, 10);

function kaufen(angaben: Angaben, jetzt: Date) {
	const roestdatum = tagVon(new Date(jetzt.getTime() - 5 * TAG));
	const versuch = speichern({ angaben, roestdatum, quelle: 'app', jetzt });
	if (versuch.ergebnis !== 'gespeichert' || versuch.packungId === undefined) {
		throw new Error(`${angaben.name} steht schon im Regal`);
	}
	return { bohneId: versuch.bohneId, packungId: versuch.packungId };
}

function einmahlenUndMitruecken(
	bohneId: number,
	packungId: number,
	vorTagen: (tage: number) => Date
): void {
	const versuch = bestellen({ ...GIANG, bohneId, jetzt: vorTagen(25) });
	if (versuch.ergebnis !== 'bestellt') throw new Error(`Es kam ${versuch.ergebnis}`);
	const { id, rezeptversionId } = versuch.bestellung;

	const trinken = (tage: number, laufzeit: number, bestellungId: number | null = null) =>
		shotEintragen({
			id: `neue-packung-${tage}`,
			rezeptversionId,
			packungId,
			bestellungId,
			zeitpunkt: vorTagen(tage),
			mahlgrad: 21,
			dosis: 18,
			ertrag: 36,
			laufzeit,
			sekundenDisplay: laufzeit + 8,
			werteVon: 'hand',
			kurve: tage === JUENGSTER ? kurveMit(36, laufzeit) : null,
			quelle: 'app',
			jetzt: vorTagen(tage)
		});
	const antworten = (antwort: 'annehmen' | 'passt-so', tage: number) => {
		const packung = rezept({ ...GIANG, bohneId }, vorTagen(tage))?.packung;
		mitrueckenBeantworten({
			aenderungId: packung?.letzteAenderung?.id ?? 0,
			vorschlagId: packung?.vorschlag?.id ?? null,
			antwort,
			kuerzel: GIANG.kuerzel,
			jetzt: vorTagen(tage)
		});
	};

	mahlgradEintragen({
		rezeptversionId,
		packungId,
		vorschlagId: null,
		kuerzel: GIANG.kuerzel,
		mahlgrad: 21,
		quelle: 'app',
		jetzt: vorTagen(25)
	});
	trinken(24, 12, id);
	antworten('passt-so', 24);
	trinken(15, 8.5);
	trinken(JUENGSTER, 8.5);
	antworten('annehmen', 14);
}
