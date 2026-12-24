import { speichern } from '#lib/server/bohnenkatalog/index.ts';
import {
	bestellen,
	mahlgradEintragen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	shotEintragen,
	type Roestgrad
} from '#lib/server/rezeptbuch/index.ts';

type Kurzfassung = [
	name: string,
	roesterei: string,
	roestgrad: Roestgrad,
	laender: string,
	geschmack: string
];
type Angaben = Parameters<typeof speichern>[0]['angaben'];

const NORDLICHT: Angaben = {
	name: 'Nordlicht',
	roesterei: 'Kutterkaffee',
	roestgrad: 'mittel',
	arabicaAnteil: 80,
	entkoffeiniert: false,
	herkunft: ['BR', 'ET'],
	geschmackswoerter: ['Kakao', 'Haselnuss', 'Kirsche'],
	shoplink: 'https://kutterkaffee.example/nordlicht',
	pastellfarbe: 'himmel',
	aufbereitung: 'natural',
	region: 'Cerrado und Sidamo',
	varietaet: 'Catuaí und Heirloom',
	anbauhoehe: '1.100 bis 1.900 m'
};

const IM_SCHRANK: Kurzfassung[] = [
	['Kiruna', 'Fjordlabor', 'hell', 'KE', 'Jasmin, Pfirsich, Honig'],
	['Nachtruhe', 'Kutterkaffee', 'mittel', 'CO', 'Milchschokolade, Nougat'],
	['Kaimauer', 'Kutterkaffee', 'dunkel', 'IN, VN', 'Bitterschokolade, Walnuss, Rauch'],
	['Polarfuchs', 'Fjordlabor', 'hell', 'RW', 'Rote Johannisbeere, Schwarztee'],
	['Mitternachtssonne', 'Fjordlabor', 'mittel', 'GT', 'Karamell, Orange, Mandel, Vanille'],
	['Laterne', 'Halbmond', 'dunkel', 'ID', 'Zeder, Muskat'],
	['Passatwind', 'Rösterei Rückenwind', 'mittel', 'US', 'Macadamia, Ananas'],
	['Kleiner Umweg', 'Rösterei Rückenwind', 'hell', 'PA', 'Bergamotte, Papaya, Rose']
];

const GETRUNKEN: Kurzfassung[] = [
	['Hausmischung', '', 'dunkel', '', ''],
	['Sternwarte', 'Halbmond', 'mittel', 'HN, PE, UG', 'Toffee, Pflaume'],
	['Leuchtturm', 'Kutterkaffee', 'hell', 'ET', 'Zitrone, Jasmin'],
	['Erste Bahn', 'Rösterei Rückenwind', 'dunkel', 'BR', 'Kakao, Erdnuss'],
	['Eisbrecher', 'Fjordlabor', 'mittel', 'CR', 'Apfel, Honig'],
	['Sonntagskind', 'Rösterei Rückenwind', 'mittel', 'MX', 'Marzipan, Kirsche'],
	['Schlafwandler', 'Halbmond', 'dunkel', 'TZ', 'Brombeere, Zartbitter'],
	['Bergfest', 'Fjordlabor', 'hell', 'BI', 'Grapefruit, Rohrzucker'],
	['Morgenmuffel', 'Kutterkaffee', 'dunkel', 'NI', 'Lakritz, Röstbrot'],
	['Siebenschläfer', 'Halbmond', 'mittel', 'SV', 'Butterkeks, Aprikose']
];

const MINUTE = 60 * 1000;
const TAG = 24 * 60 * MINUTE;

export function regalFuellen(jetzt: Date): void {
	const vorTagen = (tage: number) => new Date(jetzt.getTime() - tage * TAG);

	GETRUNKEN.forEach((kurz, i) => {
		const gekauft = vorTagen(40 + 14 * i);
		const packung = kaufen(ausfuehren(kurz), gekauft);
		trinken(packung, gekauft);
		packungLeer({ packungId: packung.packungId, jetzt: vorTagen(28 + 14 * i) });
	});
	IM_SCHRANK.forEach((kurz, i) => kaufen(ausfuehren(kurz), vorTagen(3 + 2 * i)));

	const gustav = ausfuehren(['Gustav Gans', 'Halbmond', 'dunkel', 'BO', 'Zartbitter, Karamell']);
	trinken(kaufen(gustav, vorTagen(12)), vorTagen(9));
	const nordlicht = kaufen(NORDLICHT, vorTagen(10));
	trinken(nordlicht, vorTagen(4));
	packungSpeichern({ bohneId: nordlicht.bohneId, jetzt: vorTagen(1) });
}

function ausfuehren([name, roesterei, roestgrad, laender, geschmack]: Kurzfassung): Angaben {
	const liste = (text: string) => text.split(', ').filter(Boolean);
	return {
		name,
		roesterei,
		roestgrad,
		herkunft: liste(laender),
		geschmackswoerter: liste(geschmack)
	};
}

function kaufen(angaben: Angaben, jetzt: Date) {
	const roestdatum = new Date(jetzt.getTime() - 5 * TAG).toISOString().slice(0, 10);
	const versuch = speichern({ angaben, roestdatum, quelle: 'app', jetzt });
	if (versuch.ergebnis !== 'gespeichert' || versuch.packungId === undefined) {
		throw new Error(`${angaben.name} steht schon im Regal`);
	}
	return { bohneId: versuch.bohneId, packungId: versuch.packungId };
}

function trinken({ bohneId, packungId }: ReturnType<typeof kaufen>, jetzt: Date): void {
	packungOeffnen({ packungId, jetzt });
	const versuch = bestellen({ kuerzel: 'G', bohneId, getraenk: 'flat-white', jetzt });
	if (versuch.ergebnis !== 'bestellt') throw new Error(`Es kam ${versuch.ergebnis}`);
	const { id: bestellungId, rezeptversionId } = versuch.bestellung;
	const mahlgrad = 20.5;
	mahlgradEintragen({
		rezeptversionId,
		packungId,
		vorschlagId: null,
		kuerzel: 'G',
		mahlgrad,
		quelle: 'app',
		jetzt
	});
	const fertig = new Date(jetzt.getTime() + 2 * MINUTE);
	shotEintragen({
		id: `volles-regal-${bohneId}`,
		rezeptversionId,
		packungId,
		bestellungId,
		zeitpunkt: fertig,
		mahlgrad,
		dosis: 18,
		ertrag: 34,
		laufzeit: 15,
		sekundenDisplay: 24,
		werteVon: 'hand',
		kurve: null,
		quelle: 'app',
		jetzt: fertig
	});
}
