import sharp from 'sharp';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { bildSpeichern, bildVorbereiten, speichern } from '#lib/server/bohnenkatalog/index.ts';
import { datenbankStarten } from '#lib/server/datenbank/index.ts';
import { datenbankSchliessen } from '#lib/server/datenbank/vorbereitung.ts';
import { GET } from './+server';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(datenbankSchliessen);

test('das Bild kommt als WebP, wird nur nach einem Wechsel neu geschickt und fehlt mit 404', async () => {
	const jetzt = new Date();
	const angelegt = speichern({
		angaben: { name: 'Nordlicht', roestgrad: 'mittel' },
		quelle: 'app',
		jetzt
	});
	if (angelegt.ergebnis !== 'gespeichert') throw new Error('Die Bohne gibt es schon');
	const { bohneId } = angelegt;
	expect((await abrufen(bohneId)).status).toBe(404);
	expect((await abrufen(99)).status).toBe(404);

	const hochladen = async (background: string) => {
		const png = await sharp({ create: { width: 8, height: 10, channels: 3, background } })
			.png()
			.toBuffer();
		const versuch = await bildVorbereiten(png);
		if (versuch.ergebnis !== 'bereit') throw new Error(`Es kam ${versuch.ergebnis}`);
		bildSpeichern({ bohneId, bild: versuch.bild, jetzt });
	};

	await hochladen('red');
	const erstes = await abrufen(bohneId);
	expect(erstes.status).toBe(200);
	expect(Object.fromEntries(erstes.headers)).toMatchObject({
		'content-type': 'image/webp',
		'x-content-type-options': 'nosniff',
		'cache-control': 'private, no-cache'
	});
	expect((await sharp(await erstes.arrayBuffer()).metadata()).format).toBe('webp');

	const etag = erstes.headers.get('etag') ?? '';
	expect(etag).toMatch(/^"[^"]+"$/);
	for (const bekannt of [etag, `W/${etag}`, `"anderes", ${etag}`]) {
		const unveraendert = await abrufen(bohneId, bekannt);
		expect([unveraendert.status, await unveraendert.text()], bekannt).toEqual([304, '']);
		expect(unveraendert.headers.get('etag')).toBe(etag);
	}

	await hochladen('blue');
	const zweites = await abrufen(bohneId, etag);
	expect(zweites.status).toBe(200);
	expect(zweites.headers.get('etag')).not.toBe(etag);
});

async function abrufen(id: number, bekannt?: string) {
	const request = new Request(`http://localhost/bohnen/${id}/bild`, {
		headers: bekannt ? { 'If-None-Match': bekannt } : {}
	});
	return GET({ params: { id: String(id) }, request } as Parameters<typeof GET>[0]);
}
