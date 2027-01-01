import sharp from 'sharp';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { MINUTE } from '#lib/dauer.ts';
import { bild, loeschen, speichern } from '#lib/server/bohnenkatalog/index.ts';
import { datenbankStarten } from '#lib/server/datenbank/index.ts';
import { datenbankSchliessen } from '#lib/server/datenbank/vorbereitung.ts';
import { mcpVerbinden } from '#lib/server/mcp/vorbereitung.ts';
import { fallback } from '../../mcp/+server';
import { POST } from './+server';

const SCHLUESSEL = 'ein-erfundener-MCP-Schluessel-mit-ueber-32-Zeichen';
const START = Date.UTC(2027, 0, 1, 12);

beforeEach(async () => {
	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-erfundener-Schluessel-mit-ueber-32-Zeichen');
	vi.stubEnv('MCP_SCHLUESSEL', SCHLUESSEL);
	vi.setSystemTime(START);
	await datenbankStarten(':memory:');
});
afterEach(() => {
	datenbankSchliessen();
	vi.unstubAllEnvs();
	vi.useRealTimers();
});

const verbinden = () =>
	mcpVerbinden(
		async (request) => fallback({ request } as unknown as Parameters<typeof fallback>[0]),
		{ schluessel: SCHLUESSEL }
	);

function anlegen(name: string): number {
	const angaben = { name, roestgrad: 'mittel' } as const;
	const angelegt = speichern({ angaben, quelle: 'app', jetzt: new Date() });
	if (angelegt.ergebnis !== 'gespeichert') throw new Error(`Es kam ${angelegt.ergebnis}`);
	return angelegt.bohneId;
}

const flaeche = (background: string) =>
	sharp({ create: { width: 8, height: 10, channels: 3, background } })
		.png()
		.toBuffer();

const tokenAus = ({ befehl }: { befehl: string }): string => {
	const [, token] = /'http:\/\/localhost\/bildannahme\/([^'/]+)'$/.exec(befehl) ?? [];
	if (!token) throw new Error(`Im Befehl fehlt die Adresse: ${befehl}`);
	return token;
};

async function schicken(token: string, datei: Uint8Array<ArrayBuffer>) {
	const request = new Request(`http://localhost/bildannahme/${token}`, {
		method: 'POST',
		headers: { 'content-length': String(datei.byteLength) },
		body: datei
	});
	const antwort = await POST({ params: { token }, request } as Parameters<typeof POST>[0]);
	return { status: antwort.status, ...(await antwort.json()) };
}

test('ein Bild kommt über die Adresse genau einmal an, und ein vorhandenes ersetzt nur, wer es ausdrücklich sagt', async () => {
	const bohneId = anlegen('Nordlicht');
	const andere = anlegen('Südlicht');
	const { fragen } = await verbinden();
	const [rot, blau] = [await flaeche('red'), await flaeche('blue')];

	const antwort = await fragen('bildHochladen', { bohneId });
	expect(antwort).toMatchObject({
		bohne: { id: bohneId, name: 'Nordlicht' },
		gueltigMinuten: 10,
		link: `http://localhost/bohnen/${bohneId}`
	});
	expect(bild(bohneId)).toBeNull();
	const token = tokenAus(antwort);
	expect(await schicken(token, rot)).toEqual({ status: 200, ergebnis: 'gespeichert' });
	const erstes = bild(bohneId);
	expect(erstes).not.toBeNull();

	expect(await schicken(token, blau)).toMatchObject({ status: 409 });
	expect(await fragen('bildHochladen', { bohneId })).toEqual({
		fehler: expect.stringContaining('ersetzen: true')
	});
	expect(bild(bohneId)).toEqual(erstes);

	const ersetzend = tokenAus(await fragen('bildHochladen', { bohneId, ersetzen: true }));
	expect(await schicken(ersetzend, blau)).toMatchObject({ status: 200 });
	expect(bild(bohneId)?.bild).not.toEqual(erstes?.bild);
	expect(await schicken(ersetzend, rot)).toMatchObject({ status: 409 });
	expect(bild(andere)).toBeNull();

	const { bohnen } = await fragen('bohnenSuchen');
	const mitBild = bohnen.filter(({ hatBild }: { hatBild?: true }) => hatBild);
	expect(mitBild.map(({ id }: { id: number }) => id)).toEqual([bohneId]);
});

test('abgelaufene, veränderte und fremde Adressen nehmen nichts an', async () => {
	const bohneId = anlegen('Nordlicht');
	const andere = anlegen('Südlicht');
	const { fragen } = await verbinden();
	const datei = await flaeche('red');
	const token = tokenAus(await fragen('bildHochladen', { bohneId }));

	const teile = token.split('.');
	const veraendert = [
		'',
		'x',
		token.slice(0, -1),
		[andere, ...teile.slice(1)].join('.'),
		[teile[0], teile[1], Number(teile[2]) + MINUTE, teile[3]].join('.')
	];
	for (const falsch of veraendert) {
		expect(await schicken(falsch, datei), falsch).toMatchObject({ status: 403 });
	}
	vi.stubEnv('MCP_SCHLUESSEL', 'ein-anderer-MCP-Schluessel-mit-ueber-32-Zeichen');
	expect(await schicken(token, datei)).toMatchObject({ status: 403 });
	vi.stubEnv('MCP_SCHLUESSEL', SCHLUESSEL);

	vi.setSystemTime(START + 10 * MINUTE + 1);
	expect(await schicken(token, datei)).toMatchObject({ status: 403 });
	expect([bild(bohneId), bild(andere)]).toEqual([null, null]);

	vi.setSystemTime(START + 10 * MINUTE);
	expect(await schicken(token, datei)).toMatchObject({ status: 200 });
});

test('was kein Bild oder zu groß ist, wird abgelehnt, und die Adresse gilt danach weiter', async () => {
	const bohneId = anlegen('Nordlicht');
	const { fragen } = await verbinden();
	expect(await fragen('bildHochladen', { bohneId: 99 })).toEqual({
		fehler: expect.stringContaining('gibt es nicht')
	});
	const token = tokenAus(await fragen('bildHochladen', { bohneId }));

	expect(await schicken(token, Buffer.from('<svg/>'))).toMatchObject({ status: 415 });
	expect(await schicken(token, Buffer.alloc(15 * 1024 * 1024 + 1))).toMatchObject({ status: 413 });
	expect(bild(bohneId)).toBeNull();
	expect(await schicken(token, await flaeche('red'))).toMatchObject({ status: 200 });

	const geloeschte = anlegen('Südlicht');
	const verwaist = tokenAus(await fragen('bildHochladen', { bohneId: geloeschte }));
	loeschen({ bohneId: geloeschte });
	expect(await schicken(verwaist, await flaeche('red'))).toMatchObject({ status: 404 });
});
