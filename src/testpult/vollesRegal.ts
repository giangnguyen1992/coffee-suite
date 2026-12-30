import { MINUTE, TAG } from '#lib/dauer.ts';
import {
	prepareImage,
	save,
	saveImage,
	search,
	type PreparedImage
} from '#lib/server/beanCatalog/index.ts';
import {
	bestellen,
	mahlgradEintragen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	shotEintragen,
	type Roestgrad
} from '#lib/server/rezeptbuch/index.ts';
import kiruna from './fotos/kiruna.webp?inline';
import leuchtturm from './fotos/leuchtturm.webp?inline';
import nordlicht from './fotos/nordlicht.webp?inline';

type Kurzfassung = [
	name: string,
	roesterei: string,
	roestgrad: Roestgrad,
	herkunft: string,
	geschmack: string
];
type Angaben = Parameters<typeof save>[0]['details'];

export const NORDLICHT: Angaben = {
	name: 'Nordlicht',
	roaster: 'Kutterkaffee',
	roastLevel: 'mittel',
	arabicaShare: 80,
	isDecaf: false,
	origin: ['BR', 'ET'],
	tastingNotes: ['Kakao', 'Haselnuss', 'Kirsche'],
	shopLink: 'https://kutterkaffee.example/nordlicht',
	pastelColor: 'himmel',
	processing: 'natural',
	region: 'Cerrado und Sidamo',
	variety: 'Catuaí und Heirloom',
	altitude: '1.100 bis 1.900 m'
};

const IM_SCHRANK: Kurzfassung[] = [
	['Kiruna', 'Fjordlabor', 'hell', 'KE', 'Jasmin, Pfirsich, Honig'],
	['Nachtruhe', 'Kutterkaffee', 'mittel', 'CO', 'Milchschokolade, Nougat'],
	['Kaimauer', 'Kutterkaffee', 'dunkel', 'IN, VN', 'Bitterschokolade, Walnuss, Rauch'],
	['Polarfuchs', 'Fjordlabor', 'hell', 'RW', 'Rote Johannisbeere, Schwarztee'],
	['Mitternachtssonne', 'Fjordlabor', 'mittel', 'GT', 'Karamell, Orange, Mandel, Vanille'],
	['Laterne', 'Halbmond', 'dunkel', 'ID', 'Zeder, Muskat'],
	['Passatwind', 'Rösterei Rückenwind', 'mittel', 'US', 'Macadamia, Ananas'],
	['Kleiner Umweg', 'Rösterei Rückenwind', 'hell', 'PA', 'Bergamotte, Papaya, Rose'],
	[
		'Weltenbummler',
		'Halbmond',
		'mittel',
		'mittelamerika, suedamerika, afrika, asien-pazifik',
		'Nougat, Rosine'
	]
];

export const GETRUNKEN: Kurzfassung[] = [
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

const FOTOS = { Nordlicht: nordlicht, Kiruna: kiruna, Leuchtturm: leuchtturm };

export type Fotos = Map<string, PreparedImage>;

export async function fotosVorbereiten(): Promise<Fotos> {
	const fotos: Fotos = new Map();
	for (const [name, foto] of Object.entries(FOTOS)) {
		const vorbereitung = await prepareImage(await (await fetch(foto)).bytes());
		if (vorbereitung.result !== 'ready') throw new Error(`Das Foto von ${name} ist kaputt`);
		fotos.set(name, vorbereitung.image);
	}
	return fotos;
}

export function regalFuellen(fotos: Fotos, jetzt: Date): void {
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
	const offene = kaufen(NORDLICHT, vorTagen(10));
	trinken(offene, vorTagen(4));
	packungSpeichern({ bohneId: offene.bohneId, jetzt: vorTagen(1) });

	for (const { id: bohneId, name } of search()) {
		const bild = fotos.get(name);
		if (bild) saveImage({ beanId: bohneId, image: bild, now: jetzt });
	}
}

export function ausfuehren([
	name,
	roesterei,
	roestgrad,
	herkunft,
	geschmack
]: Kurzfassung): Angaben {
	const liste = (text: string) => text.split(', ').filter(Boolean);
	return {
		name,
		roaster: roesterei,
		roastLevel: roestgrad,
		origin: liste(herkunft),
		tastingNotes: liste(geschmack)
	};
}

export function kaufen(angaben: Angaben, jetzt: Date) {
	const roestdatum = new Date(jetzt.getTime() - 5 * TAG).toISOString().slice(0, 10);
	const versuch = save({ details: angaben, roastDate: roestdatum, source: 'app', now: jetzt });
	if (versuch.result !== 'saved' || versuch.bagId === undefined) {
		throw new Error(`${angaben.name} steht schon im Regal`);
	}
	return { bohneId: versuch.beanId, packungId: versuch.bagId };
}

function trinken({ bohneId, packungId }: ReturnType<typeof kaufen>, jetzt: Date): void {
	packungOeffnen({ packungId, jetzt });
	const versuch = bestellen({ kuerzel: 'G', bohneId, getraenk: 'milchgetraenk', jetzt });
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
