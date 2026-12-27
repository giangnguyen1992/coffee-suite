import { STUNDE } from '#lib/dauer.ts';

const minutengenau = new Intl.DateTimeFormat('sv-SE', {
	dateStyle: 'short',
	timeStyle: 'short',
	timeZone: 'Europe/Berlin'
});

export function zeitpunktAlsText(zeitpunkt: Date): string {
	return minutengenau.format(zeitpunkt).padStart('JJJJ-MM-TT HH:MM'.length, '0');
}

export function zeitpunktLesen(text: string): Date | null {
	const inUtc = Date.parse(`${text.replace(' ', 'T')}Z`);
	if (Number.isNaN(inUtc)) return null;
	const [zurSommerzeit, zurWinterzeit] = [2, 1].map((stunden) => inUtc - stunden * STUNDE);
	for (const moeglicher of [zurSommerzeit, zurWinterzeit]) {
		const zeitpunkt = new Date(moeglicher ?? NaN);
		if (zeitpunktAlsText(zeitpunkt) === text) return zeitpunkt;
	}
	return null;
}

export function tagesbeginn(tag: string): Date {
	const inUtc = new Date(`${tag}T00:00:00Z`);
	const zuHause = Date.parse(`${zeitpunktAlsText(inUtc).replace(' ', 'T')}Z`);
	return new Date(2 * inUtc.getTime() - zuHause);
}
