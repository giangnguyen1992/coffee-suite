import { expect, test } from 'vite-plus/test';
import { tagesname } from './datum.ts';

test('der Tagesname richtet sich nach Mitternacht in Berlin', () => {
	const faelle = [
		['2026-12-25T07:00:00Z', '2026-12-25T06:40:00Z', 'Heute'],
		['2026-12-25T07:00:00Z', '2026-12-24T23:00:00Z', 'Heute'],
		['2026-12-25T07:00:00Z', '2026-12-24T22:59:59Z', 'Gestern'],
		['2026-12-24T23:30:00Z', '2026-12-24T22:30:00Z', 'Gestern'],
		['2026-12-25T07:00:00Z', '2026-12-23T22:59:59Z', 'Mittwoch, 23.12.'],
		['2026-12-25T07:00:00Z', '2026-12-20T14:30:00Z', 'Sonntag, 20.12.'],
		['2026-07-02T21:59:00Z', '2026-07-01T22:00:00Z', 'Heute'],
		['2026-07-02T21:59:00Z', '2026-07-01T21:59:00Z', 'Gestern'],
		['2026-03-29T22:30:00Z', '2026-03-28T23:00:00Z', 'Gestern'],
		['2026-03-29T21:30:00Z', '2026-03-28T23:00:00Z', 'Heute'],
		['2026-10-25T22:59:00Z', '2026-10-24T22:00:00Z', 'Heute'],
		['2026-10-25T23:00:00Z', '2026-10-24T22:00:00Z', 'Gestern'],
		['2027-01-01T08:00:00Z', '2026-12-31T22:30:00Z', 'Gestern'],
		['2027-01-01T08:00:00Z', '2026-12-31T23:30:00Z', 'Heute'],
		['2027-01-02T08:00:00Z', '2026-12-31T22:30:00Z', 'Donnerstag, 31.12.2026'],
		['2027-01-09T08:00:00Z', '2027-01-03T08:00:00Z', 'Sonntag, 3.1.']
	] as const;
	for (const [jetzt, zeitpunkt, name] of faelle) {
		expect(tagesname(new Date(zeitpunkt), new Date(jetzt)), `${zeitpunkt} um ${jetzt}`).toBe(name);
	}
});
