import { TAG } from './dauer.ts';
const KURZ = { day: 'numeric', month: 'numeric', year: 'numeric' } as const;

const zuHause = new Intl.DateTimeFormat('de-DE', { ...KURZ, timeZone: 'Europe/Berlin' });
const uhr = new Intl.DateTimeFormat('de-DE', {
	hour: '2-digit',
	minute: '2-digit',
	timeZone: 'Europe/Berlin'
});
const monatstag = new Intl.DateTimeFormat('de-DE', {
	day: 'numeric',
	month: 'long',
	timeZone: 'Europe/Berlin'
});
const ohneUhrzeit = new Intl.DateTimeFormat('de-DE', { ...KURZ, timeZone: 'UTC' });

export function zeitpunktAlsDatum(zeitpunkt: Date): string {
	return zuHause.format(zeitpunkt);
}

export function tagImMonat(zeitpunkt: Date): string {
	return monatstag.format(zeitpunkt);
}

export function tagAlsDatum(tag: string): string {
	return ohneUhrzeit.format(new Date(`${tag}T00:00:00Z`));
}

export function uhrzeit(zeitpunkt: Date): string {
	return uhr.format(zeitpunkt).replace(/^0/, '');
}

const kalendertag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
const MIT_WOCHENTAG = {
	weekday: 'long',
	day: 'numeric',
	month: 'numeric',
	timeZone: 'Europe/Berlin'
} as const;
const wochentag = new Intl.DateTimeFormat('de-DE', MIT_WOCHENTAG);
const wochentagMitJahr = new Intl.DateTimeFormat('de-DE', { ...MIT_WOCHENTAG, year: 'numeric' });

export function kalendertagVon(zeitpunkt: Date): string {
	return kalendertag.format(zeitpunkt);
}

export function tageZwischen(von: string, bis: string): number {
	return (Date.parse(bis) - Date.parse(von)) / TAG;
}

export function tagesname(zeitpunkt: Date, jetzt: Date): string {
	const [tag, heute] = [kalendertagVon(zeitpunkt), kalendertagVon(jetzt)];
	const tageHer = tageZwischen(tag, heute);
	if (tageHer === 0) return 'Heute';
	if (tageHer === 1) return 'Gestern';
	const istDiesesJahr = tag.slice(0, 4) === heute.slice(0, 4);
	return (istDiesesJahr ? wochentag : wochentagMitJahr).format(zeitpunkt);
}

const relativ = new Intl.RelativeTimeFormat('de-DE', { numeric: 'auto' });

export function relativerTag(zeitpunkt: Date, jetzt: Date): string {
	return relativ.format(tageZwischen(kalendertagVon(jetzt), kalendertagVon(zeitpunkt)), 'day');
}
