import { createTransport } from '@sentry/node';
import { mkdtempSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { meldungenStarten } from '../reporting';
import { datenbank, datenbankStarten } from './index';
import { naechtlichPruefen } from './naechtlich';

let ordner: string;
let pfad: string;

beforeEach(async () => {
	vi.stubEnv('TZ', 'Europe/Berlin');
	ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	pfad = join(ordner, 'bohnzo.sqlite');
	await datenbankStarten(pfad);
});
afterEach(() => {
	datenbank().close();
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	meldungenStarten();
});

test('zwischen zwei Mal 3 Uhr entsteht genau eine Kopie, 14 Tage bleiben sie liegen', async () => {
	const pruefen = async (tag: number, uhrzeit: string) => {
		const [stunde, minute] = uhrzeit.split(':').map(Number);
		await naechtlichPruefen(pfad, new Date(2026, 11, tag, stunde, minute));
		return naechte();
	};

	expect(await pruefen(1, '14:00')).toEqual(['1.12. 14:00']);
	expect(await pruefen(2, '02:59')).toEqual(['1.12. 14:00']);
	expect(await pruefen(2, '03:00')).toEqual(['1.12. 14:00', '2.12. 03:00']);
	await datenbankStarten(pfad);
	expect(await pruefen(2, '03:02')).toHaveLength(2);
	expect(await pruefen(3, '02:30')).toHaveLength(2);
	expect(await pruefen(4, '09:12')).toEqual(['1.12. 14:00', '2.12. 03:00', '4.12. 09:12']);

	const fremde = [
		'vor-deploy-2026-01-01T03-00-00-000Z.sqlite',
		'vor-migration-1-2026-01-01T03-00-00-000Z.sqlite',
		'vor-zurueckspielen-2026-01-01T03-00-00-000Z.sqlite',
		'naechtlich-von-hand.sqlite',
		'Notiz.txt'
	];
	for (const name of fremde) writeFileSync(join(kopienordner(), name), '');
	for (let tag = 5; tag <= 20; tag++) await pruefen(tag, '03:20');

	const naechte20 = (await pruefen(20, '23:00')).filter((nacht) => nacht.endsWith('03:20'));
	expect(naechte20).toHaveLength(15);
	expect(naechte20.at(0)).toBe('6.12. 03:20');
	expect(naechte()).toHaveLength(15);
	expect(readdirSync(kopienordner())).toEqual(expect.arrayContaining(fremde));

	vi.spyOn(console, 'error').mockImplementation(() => {});
	const gemeldet: unknown[] = [];
	vi.stubEnv('SENTRY_DSN', 'https://d8f9e1a597f8@o45116.ingest.de.sentry.io/45116255');
	meldungenStarten((optionen) =>
		createTransport(optionen, async ({ body }) => {
			gemeldet.push(body);
			return { statusCode: 200 };
		})
	);
	renameSync(pfad, `${pfad}.weg`);
	const vorher = naechte();
	expect(await pruefen(21, '03:20')).toEqual(vorher);
	expect(gemeldet).toEqual([expect.stringContaining('Die nächtliche Kopie ist misslungen')]);
	renameSync(`${pfad}.weg`, pfad);
	expect(await pruefen(21, '04:20')).toEqual([...vorher.slice(2), '21.12. 04:20']);
});

const kopienordner = () => join(ordner, 'kopien', 'bohnzo.sqlite');

function naechte() {
	return readdirSync(kopienordner())
		.map((name) => /^naechtlich-(.+T)(\d\d)-(\d\d)-(\d\d)-(\d{3}Z)\.sqlite$/.exec(name))
		.filter((teile) => teile !== null)
		.map(([, tag, h, m, s, ms]) => new Date(`${tag}${h}:${m}:${s}.${ms}`))
		.sort((a, b) => a.getTime() - b.getTime())
		.map((am) => {
			const uhrzeit = am.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
			return `${am.getDate()}.${am.getMonth() + 1}. ${uhrzeit}`;
		});
}
