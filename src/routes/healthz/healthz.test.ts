import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, vi } from 'vite-plus/test';
import { datenbankStarten } from '#lib/server/datenbank/index.ts';
import { datenbankSchliessen } from '#lib/server/datenbank/vorbereitung.ts';
import { GET } from './+server';

test('/healthz antwortet mit 200, bis die Datenbankdatei fehlt oder leer ist', async () => {
	const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	const pfad = join(ordner, 'bohnzo.sqlite');
	vi.stubEnv('DATENBANK_PFAD', pfad);
	vi.spyOn(console, 'error').mockImplementation(() => {});
	const aufrufen = () => GET({} as Parameters<typeof GET>[0]);

	await datenbankStarten();
	const gesund = await aufrufen();
	expect(gesund.status).toBe(200);
	expect(await gesund.json()).toEqual({ status: 'ok' });

	rmSync(pfad);
	const ohneDatei = await aufrufen();
	expect(ohneDatei.status).toBe(503);
	expect(await ohneDatei.text()).not.toMatch(/sqlite|database/i);

	writeFileSync(pfad, '');
	expect((await aufrufen()).status).toBe(503);

	datenbankSchliessen();
	rmSync(ordner, { recursive: true });
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});
