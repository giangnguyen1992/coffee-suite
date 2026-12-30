import { createTransport } from '@sentry/node';
import { mkdtempSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { startReporting } from '../reporting';
import { database, startDatabase } from './index';
import { checkNightly } from './nightly';

let folder: string;
let path: string;

beforeEach(async () => {
	vi.stubEnv('TZ', 'Europe/Berlin');
	folder = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	path = join(folder, 'bohnzo.sqlite');
	await startDatabase(path);
});
afterEach(() => {
	database().close();
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	startReporting();
});

test('between two times 3 o’clock exactly one backup is created, they stay for 14 days', async () => {
	const check = async (day: number, time: string) => {
		const [hour, minute] = time.split(':').map(Number);
		await checkNightly(path, new Date(2026, 11, day, hour, minute));
		return nights();
	};

	expect(await check(1, '14:00')).toEqual(['1.12. 14:00']);
	expect(await check(2, '02:59')).toEqual(['1.12. 14:00']);
	expect(await check(2, '03:00')).toEqual(['1.12. 14:00', '2.12. 03:00']);
	await startDatabase(path);
	expect(await check(2, '03:02')).toHaveLength(2);
	expect(await check(3, '02:30')).toHaveLength(2);
	expect(await check(4, '09:12')).toEqual(['1.12. 14:00', '2.12. 03:00', '4.12. 09:12']);

	const others = [
		'vor-deploy-2026-01-01T03-00-00-000Z.sqlite',
		'vor-migration-1-2026-01-01T03-00-00-000Z.sqlite',
		'vor-zurueckspielen-2026-01-01T03-00-00-000Z.sqlite',
		'naechtlich-von-hand.sqlite',
		'Notiz.txt'
	];
	for (const name of others) writeFileSync(join(backupFolder(), name), '');
	for (let day = 5; day <= 20; day++) await check(day, '03:20');

	const nights20 = (await check(20, '23:00')).filter((night) => night.endsWith('03:20'));
	expect(nights20).toHaveLength(15);
	expect(nights20.at(0)).toBe('6.12. 03:20');
	expect(nights()).toHaveLength(15);
	expect(readdirSync(backupFolder())).toEqual(expect.arrayContaining(others));

	vi.spyOn(console, 'error').mockImplementation(() => {});
	const reported: unknown[] = [];
	vi.stubEnv('SENTRY_DSN', 'https://d8f9e1a597f8@o45116.ingest.de.sentry.io/45116255');
	startReporting((options) =>
		createTransport(options, async ({ body }) => {
			reported.push(body);
			return { statusCode: 200 };
		})
	);
	renameSync(path, `${path}.weg`);
	const before = nights();
	expect(await check(21, '03:20')).toEqual(before);
	expect(reported).toEqual([expect.stringContaining('The nightly backup failed')]);
	renameSync(`${path}.weg`, path);
	expect(await check(21, '04:20')).toEqual([...before.slice(2), '21.12. 04:20']);
});

const backupFolder = () => join(folder, 'kopien', 'bohnzo.sqlite');

function nights() {
	return readdirSync(backupFolder())
		.map((name) => /^naechtlich-(.+T)(\d\d)-(\d\d)-(\d\d)-(\d{3}Z)\.sqlite$/.exec(name))
		.filter((parts) => parts !== null)
		.map(([, day, h, m, s, ms]) => new Date(`${day}${h}:${m}:${s}.${ms}`))
		.sort((a, b) => a.getTime() - b.getTime())
		.map((at) => {
			const time = at.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
			return `${at.getDate()}.${at.getMonth() + 1}. ${time}`;
		});
}
