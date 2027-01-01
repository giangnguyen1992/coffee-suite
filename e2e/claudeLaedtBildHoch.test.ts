import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { beispielstandLaden, geraetFreischalten } from './geraete';
import { MCP_SCHLUESSEL } from './passwort';

test('Claude schickt ein großes Bild mit dem Befehl aus bildHochladen, und es steht auf der Karte', async ({
	browser,
	baseURL
}, testInfo) => {
	const client = new Client({ name: 'playwright', version: '1.0.0' });
	await client.connect(
		new StreamableHTTPClientTransport(new URL('/mcp', baseURL), {
			requestInit: { headers: { authorization: `Bearer ${MCP_SCHLUESSEL}` } }
		})
	);
	const fragen = async (name: string, eingabe: Record<string, unknown> = {}) => {
		const { content, isError } = await client.callTool({ name, arguments: eingabe });
		const text = content[0]?.type === 'text' ? content[0].text : '';
		expect(isError, text).toBeFalsy();
		return JSON.parse(text);
	};
	const page = await geraetFreischalten(browser);
	await beispielstandLaden(page, 'Claude war da');
	const [{ id: bohneId }] = (await fragen('ueberblick')).offeneBohnen;

	// Rauschen lässt sich kaum packen, so wird die Datei größer als die 512 KB, die der Server ohne Einstellung annimmt.
	const noise = { type: 'gaussian', mean: 128, sigma: 40 } as const;
	const bild = await sharp({
		create: { width: 800, height: 1000, channels: 3, background: 'white', noise }
	})
		.png()
		.toBuffer();
	expect(bild.byteLength).toBeGreaterThan(1024 * 1024);
	const datei = testInfo.outputPath('tuete.png');
	await writeFile(datei, bild);

	const { befehl, link } = await fragen('bildHochladen', { bohneId, ersetzen: true });
	const hochladen = () => promisify(execFile)('sh', ['-c', befehl.replace('DATEI', datei)]);
	expect(JSON.parse((await hochladen()).stdout)).toEqual({ ergebnis: 'gespeichert' });
	expect(JSON.parse((await hochladen()).stdout)).toEqual({
		fehler: expect.stringContaining('gilt nur einmal')
	});

	await page.goto(link);
	await expect(page.locator(`img[src*="/bohnen/${bohneId}/bild"]`).first()).toBeVisible();
	const gespeichertes = await page.request.get(`/bohnen/${bohneId}/bild`);
	expect(await sharp(await gespeichertes.body()).metadata()).toMatchObject({
		format: 'webp',
		width: 800,
		height: 1000
	});
	await client.close();
});
