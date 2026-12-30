import { istGrossregion, landname } from '#lib/laender.ts';
import type { Anbauregion } from '../growingRegions';
import gezeichnete from '../outlines.json';
import afrika from './africa.json';
import amerika from './america.json';
import asienUndPazifik from './asia-and-pacific.json';

type Belegt = { text: string; quellen: string[] };
type Anteile = { arabica: number; robusta: number; andere?: number };
type Geschmack = { text: string; netz: Netz; nurGrob?: boolean };
type Landeskunde = {
	spruch: Belegt;
	arten?: Anteile & { quellen: string[] };
	geschmack: Geschmack & { quellen: string[] };
	anbauregionen: { eintraege: Anbauregion[]; quellen: string[] };
	fundstuecke: (Belegt & { ueberschrift: string })[];
};

export type Netz = {
	schokoladig: number;
	suesse: number;
	fruchtig: number;
	saeure: number;
	herb: number;
	koerper: number;
};
export type Postkarte = {
	name: string;
	umriss: string | null;
	spruch: string;
	arten?: Anteile;
	geschmack: Geschmack;
	fundstuecke: { ueberschrift: string; text: string }[];
};
type Postkarten = Partial<Record<string, Postkarte>>;

const HAWAII = { name: 'Hawaii', umriss: gezeichnete['US-HI'] };
const umrisse: Partial<Record<string, string>> = gezeichnete;

export const landeskunde: Record<string, Landeskunde> = {
	...amerika,
	...afrika,
	...asienUndPazifik
};

export const postkarten: Postkarten = postkartenDrucken(
	Object.keys(landeskunde),
	(land) => umrisse[land] ?? null
);

export const postkartenImAlbum: Postkarten = postkartenDrucken(
	Object.keys(landeskunde).filter((kennung) => !istGrossregion(kennung)),
	() => null
);

function postkartenDrucken(
	kennungen: string[],
	umrissVon: (kennung: string) => string | null
): Postkarten {
	return Object.fromEntries(
		kennungen.map((kennung) => {
			const { spruch, arten, geschmack, fundstuecke } = landeskunde[kennung];
			const motiv = { name: landname(kennung), umriss: umrissVon(kennung) };
			return [
				kennung,
				{
					...(kennung === 'US' ? HAWAII : motiv),
					spruch: spruch.text,
					arten: arten && ohneQuellen(arten),
					geschmack: ohneQuellen(geschmack),
					fundstuecke: fundstuecke.map(ohneQuellen)
				}
			];
		})
	);
}

function ohneQuellen<Angabe extends { quellen: string[] }>(
	angabe: Angabe
): Omit<Angabe, 'quellen'> {
	const { quellen: _, ...gezeigte } = angabe;
	return gezeigte;
}
