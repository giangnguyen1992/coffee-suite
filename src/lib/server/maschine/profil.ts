import { CUSTOM_FOLDER, toMachineText, type Es1WireProfile } from 'fellow-es1';
import type { Druckverlauf, Getraenk } from '../rezeptbuch';

export interface Aufspieleingabe {
	kuerzel: string;
	getraenk: Getraenk;
	bohne: string;
	rezeptversion: {
		id: number;
		nummer: number;
		dosis: number;
		verhaeltnis: number;
		temperatur: number;
		druckverlauf: Druckverlauf;
	};
	jetzt: Date;
}

export type Sollprofil = Omit<Es1WireProfile, 'settingsVersion'>;

const GETRAENKE: Record<Getraenk, string> = {
	'flat-white': 'Flat White',
	cappuccino: 'Cappuccino',
	latte: 'Latte',
	espresso: 'Espresso'
};

const UMLAUTE = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' };

const AUSGESCHALTETES_VORBRUEHEN = { druck: 3, durchfluss: 4.5, dauer: 5 };

export function profilname(kuerzel: string, getraenk: Getraenk): string {
	return umwandeln(`${kuerzel} ${GETRAENKE[getraenk]}`);
}

export function sollprofil(eingabe: Aufspieleingabe): Sollprofil {
	const { nummer, dosis, verhaeltnis, temperatur, druckverlauf } = eingabe.rezeptversion;
	const { vorbruehen, stufen, abfall } = druckverlauf;
	const { druck, durchfluss, dauer } = vorbruehen ?? AUSGESCHALTETES_VORBRUEHEN;
	const bohne = umwandeln(eingabe.bohne);
	return {
		title: profilname(eingabe.kuerzel, eingabe.getraenk),
		notes: bohne === '' ? `Version ${nummer}` : `${bohne}, Version ${nummer}`,
		dose: dosis,
		ratio: verhaeltnis,
		temperature: temperatur,
		grindSize: 0,
		adaptive: false,
		decliningTemp: 'off',
		transition: 'smooth',
		preInfusionEnabled: vorbruehen !== null,
		preInfusionHoldPressure: druck,
		preInfusionFillFlowRate: durchfluss,
		preInfusionDuration: dauer,
		infusion: stufen.map((stufe) => ({ duration: stufe.dauer, pressure: stufe.druck })),
		rampDownEnabled: abfall !== null,
		rampDownEndPressure: abfall?.druck ?? null,
		rampDownDuration: abfall?.dauer ?? null,
		folder: CUSTOM_FOLDER
	};
}

export function entspricht(profil: Record<string, unknown>, soll: Sollprofil): boolean {
	const {
		preInfusionHoldPressure,
		preInfusionFillFlowRate,
		preInfusionDuration,
		rampDownEndPressure,
		rampDownDuration,
		...immer
	} = soll;
	return enthaelt(profil, {
		...immer,
		...(soll.preInfusionEnabled && {
			preInfusionHoldPressure,
			preInfusionFillFlowRate,
			preInfusionDuration
		}),
		...(soll.rampDownEnabled && { rampDownEndPressure, rampDownDuration })
	});
}

export function abweichendeFelder(profil: Record<string, unknown>, soll: Sollprofil): string[] {
	return Object.entries(soll)
		.filter(([feld, wert]) => !enthaelt(profil[feld], wert))
		.map(([feld]) => feld);
}

function enthaelt(ist: unknown, soll: unknown): boolean {
	if (typeof soll !== 'object' || soll === null) return ist === soll;
	if (typeof ist !== 'object' || ist === null) return false;
	if (Array.isArray(soll) && (!Array.isArray(ist) || ist.length !== soll.length)) return false;
	const felder = new Map(Object.entries(ist));
	return Object.entries(soll).every(([feld, wert]) => enthaelt(felder.get(feld), wert));
}

function umwandeln(text: string): string {
	const ohneUmlaute = Object.entries(UMLAUTE).reduce(
		(bisher, [umlaut, ersatz]) => bisher.replaceAll(umlaut, ersatz),
		text.normalize('NFC')
	);
	return toMachineText(ohneUmlaute).trim();
}
