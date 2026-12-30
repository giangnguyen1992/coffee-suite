import { landname } from '#lib/laender.ts';
import { startingSuggestionsFor, type Bean } from '../beanCatalog';
import { pressureCurveToStored } from '../database/pressureCurve';

export function bohnenangaben(bohne: Omit<Bean, 'hasShots' | 'createdAt'>) {
	return {
		name: bohne.name,
		roestgrad: bohne.roastLevel,
		roesterei: bohne.roaster,
		region: bohne.region,
		varietaet: bohne.variety,
		anbauhoehe: bohne.altitude,
		aufbereitung: bohne.processing,
		arabicaAnteil: bohne.arabicaShare,
		entkoffeiniert: bohne.isDecaf,
		herkunft: bohne.origin.map(landname),
		geschmackswoerter: bohne.tastingNotes,
		shoplink: bohne.shopLink
	};
}

export function startingSuggestionsInGerman(beanId: number) {
	return startingSuggestionsFor(beanId).map((suggestion) => ({
		art: suggestion.kind,
		dosis: suggestion.dose,
		verhaeltnis: suggestion.ratio,
		temperatur: suggestion.temperature,
		druckverlauf: pressureCurveToStored(suggestion.pressureCurve),
		begruendung: suggestion.reason
	}));
}

export function bohnenlink(bohneId: number, adresse: string): string {
	return new URL(`/bohnen/${bohneId}`, adresse).href;
}
