const KURZ = { day: 'numeric', month: 'numeric', year: 'numeric' } as const;

const zuHause = new Intl.DateTimeFormat('de-DE', { ...KURZ, timeZone: 'Europe/Berlin' });
const uhr = new Intl.DateTimeFormat('de-DE', {
	hour: '2-digit',
	minute: '2-digit',
	timeZone: 'Europe/Berlin'
});
const ohneUhrzeit = new Intl.DateTimeFormat('de-DE', { ...KURZ, timeZone: 'UTC' });

export function zeitpunktAlsDatum(zeitpunkt: Date): string {
	return zuHause.format(zeitpunkt);
}

export function tagAlsDatum(tag: string): string {
	return ohneUhrzeit.format(new Date(`${tag}T00:00:00Z`));
}

export function uhrzeit(zeitpunkt: Date): string {
	return uhr.format(zeitpunkt).replace(/^0/, '');
}
