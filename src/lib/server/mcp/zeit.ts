const minutengenau = new Intl.DateTimeFormat('sv-SE', {
	dateStyle: 'short',
	timeStyle: 'short',
	timeZone: 'Europe/Berlin'
});

export function zeitpunktAlsText(zeitpunkt: Date): string {
	return minutengenau.format(zeitpunkt).padStart('JJJJ-MM-TT HH:MM'.length, '0');
}

export function tagesbeginn(tag: string): Date {
	const inUtc = new Date(`${tag}T00:00:00Z`);
	const zuHause = Date.parse(`${zeitpunktAlsText(inUtc).replace(' ', 'T')}Z`);
	return new Date(2 * inUtc.getTime() - zuHause);
}
