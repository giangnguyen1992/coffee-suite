import { istErlaubterWert } from '#lib/shotwerte.ts';
import { naechsteVersion, rezeptversion, type rezeptversionen } from '../rezeptbuch';
import { bohnenname } from '../verlaufsstand';

type Version = ReturnType<typeof rezeptversionen>[number];

export function versionVerlangen(id: number) {
	const gesuchte = rezeptversion(id);
	if (!gesuchte) throw new Error(`Die Rezeptversion ${id} gibt es nicht`);
	return gesuchte;
}

export function rezeptangaben(version: Version) {
	const { id, bohneId, getraenk, nummer, dosis, verhaeltnis, ertrag, temperatur } = version;
	const { druckverlauf, herkunft, begruendung, istBeste } = version;
	const { ueblicheLaufzeit, erwarteteLaufzeit } = version;
	return {
		id,
		bohneId,
		bohne: bohnenname(bohneId),
		getraenk,
		nummer,
		dosis,
		verhaeltnis,
		ertrag,
		temperatur,
		druckverlauf,
		herkunft,
		begruendung,
		istBeste,
		ueblicheLaufzeit,
		erwarteteLaufzeit
	};
}

export function rezeptMitMahlgrad(version: Version) {
	return { ...rezeptangaben(version), mahlgrad: eingetragenerMahlgrad(version) };
}

export function eingetragenerMahlgrad({ mahlgrad }: Pick<Version, 'mahlgrad'>): number | null {
	return mahlgrad !== null && istErlaubterWert('mahlgrad', mahlgrad) ? mahlgrad : null;
}

export function naechsteLesen(wahl: Parameters<typeof naechsteVersion>[0], jetzt: Date) {
	const naechste = naechsteVersion(wahl, jetzt);
	return naechste && { nummer: naechste.rezeptversion.nummer, grund: naechste.grund };
}
