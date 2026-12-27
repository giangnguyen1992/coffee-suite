import type { Druckverlauf } from '#lib/server/rezeptbuch/index.ts';

export interface Grenzverstoss {
	feld: string;
	wert: number;
	von: number;
	bis: number;
	ganzzahlig?: true;
	schritt?: number;
}

export function grenzenPruefen({
	dosis,
	verhaeltnis,
	temperatur,
	druckverlauf: { vorbruehen, stufen, abfall }
}: {
	dosis: number;
	verhaeltnis: number;
	temperatur: number;
	druckverlauf: Druckverlauf;
}): Grenzverstoss[] {
	const dauerPruefen = (feld: string, wert: number) => bereichPruefen(feld, wert, 1, 120);
	const druckPruefen = (feld: string, wert: number) => bereichPruefen(feld, wert, 1, 9);
	return [
		bereichPruefen('dosis', dosis, 6, 30),
		bereichPruefen('verhaeltnis', verhaeltnis, 1, 5),
		bereichPruefen('temperatur', temperatur, 50, 94),
		vorbruehen && [
			ganzeZahlPruefen('vorbruehen.druck', vorbruehen.druck, 1, 9),
			bereichPruefen('vorbruehen.durchfluss', vorbruehen.durchfluss, 1, 6.5),
			dauerPruefen('vorbruehen.dauer', vorbruehen.dauer)
		],
		bereichPruefen('stufen', stufen.length, 1, 10),
		stufen.map(({ druck, dauer }, index) => [
			druckPruefen(`stufen.${index + 1}.druck`, druck),
			dauerPruefen(`stufen.${index + 1}.dauer`, dauer)
		]),
		abfall && [
			druckPruefen('abfall.druck', abfall.druck),
			dauerPruefen('abfall.dauer', abfall.dauer)
		]
	]
		.flat(2)
		.filter((verstoss) => verstoss !== null);
}

export function bereichPruefen(
	feld: string,
	wert: number,
	von: number,
	bis: number
): Grenzverstoss | null {
	return wert >= von && wert <= bis ? null : { feld, wert, von, bis };
}

function ganzeZahlPruefen(
	feld: string,
	wert: number,
	von: number,
	bis: number
): Grenzverstoss | null {
	if (Number.isInteger(wert)) return bereichPruefen(feld, wert, von, bis);
	return { feld, wert, von, bis, ganzzahlig: true };
}
