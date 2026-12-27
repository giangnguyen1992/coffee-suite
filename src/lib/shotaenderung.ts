import { aufzaehlung } from './aufzaehlung.ts';
import type { Shotaenderung } from '#lib/server/rezeptbuch/index.ts';

const zahl = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function folgensatz(aenderung: Shotaenderung): string | null {
	const { beste, alsNaechstes, eingemahlen, vorschlagOffen, ueblicheLaufzeit, duellEntschieden } =
		aenderung;
	const teile: string[] = [];
	if (beste?.nachher) teile.push(`ist Version ${beste.nachher.nummer} wieder die beste`);
	const naechste = alsNaechstes?.nachher;
	if (naechste?.grund === 'nochmal') teile.push(`kommt Version ${naechste.nummer} nochmal dran`);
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

export function mitFolgensatz(geschafft: string, aenderung: Shotaenderung): string {
	const satz = folgensatz(aenderung);
	return satz ? `${geschafft} ${satz}` : geschafft;
}

function laufzeitTeil(uebliche: NonNullable<Shotaenderung['ueblicheLaufzeit']>['nachher']): string {
	if (!uebliche) return 'gibt es keine übliche Laufzeit mehr';
	const { laufzeit, ertrag } = uebliche;
	return `ist die übliche Laufzeit jetzt ${zahl.format(laufzeit)} s für ${zahl.format(ertrag)} g`;
}
