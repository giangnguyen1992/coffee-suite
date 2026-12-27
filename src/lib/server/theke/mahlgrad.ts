import { istErlaubterWert } from '#lib/shotwerte.ts';
import type { Bestellung, rezeptversion } from '../rezeptbuch';
import { hatSelbeBestellungUndSelbeVersion } from './uebertragung';

export type Mahlgradangabe =
	| { art: 'eingetragen'; wert: number }
	| { art: 'vorschlag'; wert: number }
	| { art: 'packung-leer'; wert: number | null }
	| { art: 'fehlt' };

let zuletztGelesen: { bestellung: Bestellung; wert: number } | undefined;

export function mahlgradLesen(
	bestellung: Bestellung,
	{ packung }: NonNullable<ReturnType<typeof rezeptversion>>
): Mahlgradangabe {
	if (packung?.id !== bestellung.packungId) {
		const gemerkter =
			zuletztGelesen && hatSelbeBestellungUndSelbeVersion(zuletztGelesen.bestellung, bestellung)
				? zuletztGelesen
				: null;
		return { art: 'packung-leer', wert: gemerkter?.wert ?? null };
	}
	const { letzteAenderung, ersterMahlgrad } = packung;
	const angezeigter = letzteAenderung?.auf ?? ersterMahlgrad?.mahlgrad;
	if (angezeigter !== undefined && !istErlaubterWert('mahlgrad', angezeigter))
		return { art: 'fehlt' };
	if (letzteAenderung) {
		zuletztGelesen = { bestellung, wert: letzteAenderung.auf };
		return { art: 'eingetragen', wert: letzteAenderung.auf };
	}
	return ersterMahlgrad ? { art: 'vorschlag', wert: ersterMahlgrad.mahlgrad } : { art: 'fehlt' };
}

export function eingetragenerMahlgrad(angabe: Mahlgradangabe): number | null {
	switch (angabe.art) {
		case 'eingetragen':
		case 'packung-leer':
			return angabe.wert;
		case 'vorschlag':
		case 'fehlt':
			return null;
		default:
			return angabe satisfies never;
	}
}
