import type { Shotaenderung } from '#lib/server/rezeptbuch/index.ts';

const zahl = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const aufzaehlung = new Intl.ListFormat('de');

export function folgensatz(aenderung: Shotaenderung): string | null {
	const { beste, eingemahlen, vorschlagOffen, ueblicheLaufzeit, duellEntschieden } = aenderung;
	const teile: string[] = [];
	if (beste) teile.push(`ist Version ${beste.nachher.nummer} wieder die beste`);
	if (eingemahlen) {
		teile.push(`ist die Packung ${eingemahlen.nachher ? 'wieder' : 'nicht mehr'} eingemahlen`);
	}
	if (vorschlagOffen) {
		teile.push(`ist der Vorschlag zum Mahlgrad ${vorschlagOffen.nachher ? 'wieder da' : 'weg'}`);
	}
	if (ueblicheLaufzeit) teile.push(laufzeitTeil(ueblicheLaufzeit.nachher));
	if (duellEntschieden && !duellEntschieden.nachher) teile.push('zählt das Duell nicht mehr');
	if (duellEntschieden?.nachher && beste) teile.push('zählt das Duell wieder');
	return teile.length > 0 ? `Dadurch ${aufzaehlung.format(teile)}.` : null;
}

function laufzeitTeil(uebliche: NonNullable<Shotaenderung['ueblicheLaufzeit']>['nachher']): string {
	if (!uebliche) return 'gibt es keine übliche Laufzeit mehr';
	const { laufzeit, ertrag } = uebliche;
	return `ist die übliche Laufzeit jetzt ${zahl.format(laufzeit)} s für ${zahl.format(ertrag)} g`;
}
