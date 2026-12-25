import { rezept, rezeptversion, type Shot } from '../rezeptbuch';
import type { AktiveBestellung } from './stand';

export type Shotangaben = ReturnType<typeof shotangaben> & {
	vergleich: (Pick<Shot, 'ertrag'> & { kurve: NonNullable<Shot['kurve']> }) | null;
};

export function shotangaben(
	{ id, kuerzel, name, figur, getraenk, rezeptversionId, packungId }: AktiveBestellung,
	{ dosis, ertrag, druckverlauf }: NonNullable<ReturnType<typeof rezeptversion>>,
	mahlgrad: number
) {
	return {
		bestellungId: id,
		person: { kuerzel, name, figur },
		getraenk,
		rezeptversionId,
		packungId,
		mahlgrad,
		dosis,
		ertrag,
		druckverlauf
	};
}

export function vergleichLesen(
	bestellung: AktiveBestellung,
	jetzt: Date
): Shotangaben['vergleich'] {
	const vergleichsShot = rezept(bestellung, jetzt)?.vergleichsShot;
	if (!vergleichsShot?.kurve) return null;
	return { kurve: vergleichsShot.kurve, ertrag: vergleichsShot.ertrag };
}
