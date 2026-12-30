import { TAG } from '#lib/dauer.ts';
import { createTransport } from '@sentry/node';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { handle, handleError } from '../../../hooks.server';
import { browserfehlerMelden, browserfehlerSchema, einmalMelden, meldungenStarten } from './index';

const GEHEIMNISSE = {
	HAUSHALTSPASSWORT: 'Mokka & "Kännchen" 7\\8/9+1 ☕',
	COOKIE_SCHLUESSEL: 'q0/7Zr+PpXn2sVY5uTgKJ9d1mWc8LhEoRb3iAfQxNe4=',
	MCP_SCHLUESSEL: 'ein-erfundener.MCP~Schluessel_mit+ueber/32=',
	FELLOW_EMAIL: 'kaffee+fellow@example.invalid',
	FELLOW_PASSWORT: 'Tamper\tund\nSieb'
};
const COOKIE = '1798132185417.KHSo0EzrXsKRzF4hwWvh6Wn75BySZ3oWUE9p8qLFp5w';
const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJnaWFuZyJ9.c2lnbmF0dXItYXVzLWRlbS1UZXN0';
const DSN = 'https://d8f9e1a597f811f841a68d9712a7064f@o45116.ingest.de.sentry.io/45116255';

const klartext = [...Object.values(GEHEIMNISSE), COOKIE, TOKEN];
const schreibweisen = klartext.flatMap((wert) => {
	const json = JSON.stringify(wert).slice(1, -1);
	const nurAscii = json.replace(
		/[^ -~]/g,
		(zeichen) => `\\u${zeichen.charCodeAt(0).toString(16).padStart(4, '0')}`
	);
	const url = encodeURIComponent(wert);
	const formular = new URLSearchParams({ x: wert }).toString().slice(2);
	const kleineZiffern = url.replace(/%../g, (byte) => byte.toLowerCase());
	const imPfad = new URL(`/${wert}`, 'http://localhost').pathname.slice(1);
	return [
		wert,
		json,
		nurAscii,
		JSON.stringify(json).slice(1, -1),
		url,
		formular,
		kleineZiffern,
		imPfad
	];
});
const allesGeheime =
	`${schreibweisen.join(' | ')} | Cookie: bohnzo_zugang=${COOKIE}; a=b | ` +
	`authorization: Bearer opakes-Token-4711 | {"cookie":"bohnzo_zugang=${COOKIE}"}`;

let umschlaege: string[];

beforeEach(() => {
	for (const [name, wert] of Object.entries(GEHEIMNISSE)) vi.stubEnv(name, wert);
	vi.stubEnv('SENTRY_DSN', DSN);
	vi.spyOn(console, 'error').mockImplementation(() => {});
	umschlaege = [];
	aufnehmen();
});
afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	meldungenStarten();
});

test('gemeldet wird nur Unerwartetes, und nie steht ein Geheimnis im Umschlag oder im Log', async () => {
	const ursache = new RangeError(`Mahlgrad kaputt: ${allesGeheime}`);
	const fehler = new TypeError(`Shot kaputt: ${allesGeheime}`, { cause: ursache });
	await serverfehler({ kind: 'unknown', error: fehler });
	expect(umschlaege).toHaveLength(1);
	expect(ereignis()).toMatchObject({
		transaction: '/bohnen/[id]',
		tags: { seite: 'server', methode: 'POST' },
		exception: {
			values: [
				{ type: 'RangeError', value: expect.stringMatching(/^Mahlgrad kaputt: █ \| █/) },
				{
					type: 'TypeError',
					value: expect.stringMatching(/^Shot kaputt: █ \| █/),
					stacktrace: {
						frames: expect.arrayContaining([
							expect.objectContaining({ filename: expect.stringContaining('reporting.test.ts') })
						])
					}
				}
			]
		}
	});

	const browser = {
		art: 'TypeError',
		text: `Im Browser: ${allesGeheime}`,
		stack: `antippen@https://bohnzo.giangnguyen.de/_app/start.js:7:42\n${allesGeheime}`,
		pfad: `/bohnen/7?passwort=${encodeURIComponent(GEHEIMNISSE.HAUSHALTSPASSWORT)}`,
		version: 'a1b2c3'
	};
	browserfehlerMelden(browserfehlerSchema.parse(browser));
	const amEnde = `${'x'.repeat(9_990)}${GEHEIMNISSE.COOKIE_SCHLUESSEL}`.slice(0, 10_000);
	browserfehlerMelden(browserfehlerSchema.parse({ ...browser, text: amEnde }));
	expect(umschlaege).toHaveLength(3);
	expect(umschlaege[2]).not.toContain(GEHEIMNISSE.COOKIE_SCHLUESSEL.slice(0, 10));
	expect(ereignis(1)).toMatchObject({
		release: 'a1b2c3',
		transaction: '/bohnen/7',
		tags: { seite: 'browser' },
		exception: {
			values: [
				{
					type: 'TypeError',
					value: expect.stringMatching(/^Im Browser: █ \| █/),
					stacktrace: { frames: [{ function: 'antippen', lineno: 7, colno: 42 }] }
				}
			]
		}
	});

	const imLog = geloggt().join('\n');
	expect(imLog).toMatch(/^TypeError: Shot kaputt: █ \| █.*\n +at .*reporting\.test\.ts/);
	expect(imLog).toMatch(
		/^Ursache: RangeError: Mahlgrad kaputt: █ \| █.*\n +at .*reporting\.test\.ts/m
	);
	for (const text of [...umschlaege, imLog]) {
		for (const geheim of [...schreibweisen, 'opakes-Token']) {
			expect(text).not.toContain(geheim);
			expect(text).not.toContain(JSON.stringify(geheim).slice(1, -1));
		}
	}

	const gesperrt = await handle({
		event: { ...anfrage(), isRemoteRequest: true },
		resolve: async () => {
			browserfehlerMelden(browser);
			return new Response();
		}
	});
	expect(gesperrt.status).toBe(401);
	expect(() => browserfehlerSchema.parse({ ...browser, cookie: COOKIE })).toThrow();
	await serverfehler({ kind: 'framework', error: { status: 404, message: 'Not Found' } });
	await serverfehler({ kind: 'app', error: { status: 401, message: 'Gesperrt' } });
	await serverfehler({ kind: 'validation', error: { status: 400, message: 'x' }, issues: [] });
	expect(umschlaege).toHaveLength(3);

	vi.stubEnv('SENTRY_DSN', undefined);
	aufnehmen();
	await serverfehler({ kind: 'unknown', error: fehler });
	browserfehlerMelden(browser);
	expect(umschlaege).toHaveLength(3);
});

test('derselbe Fehler kommt einmal durch und erst wieder, nachdem er 24 Stunden ausblieb', () => {
	const START = Date.UTC(2026, 11, 25, 3);
	const kopie = (zeitpunkt: string, grund = 'fehlt') =>
		new Error('Kopie misslungen', { cause: new RangeError(`naechtlich-${zeitpunkt} ${grund}`) });
	const kommtDurch = (fehler: unknown, jetzt: number, herkunft = { ort: '/mcp' }) => {
		const vorher = geloggt().length;
		einmalMelden(fehler, herkunft, jetzt);
		expect(umschlaege).toHaveLength(geloggt().length);
		return geloggt().length > vorher;
	};

	expect(kommtDurch(kopie('2026-12-25T03-00-00-000Z'), START)).toBe(true);
	expect(kommtDurch(kopie('2026-12-25T04-00-00-000Z'), START + 1)).toBe(false);
	expect(kommtDurch(kopie('2026-12-25T05:00:00.000Z'), START + TAG)).toBe(false);
	expect(kommtDurch(kopie('2026-12-25T03-00-00-000Z', 'ist voll'), START + TAG)).toBe(true);
	expect(kommtDurch(kopie('2026-12-25T03-00-00-000Z'), START + TAG, { ort: '/' })).toBe(true);
	expect(kommtDurch(kopie('2026-12-26T03-00-00-000Z'), START + 2 * TAG - 1)).toBe(false);
	expect(kommtDurch(kopie('2026-12-27T03-00-00-000Z'), START + 3 * TAG - 1)).toBe(true);
});

type Eingang = Parameters<typeof handleError>[0];
type Fall = Eingang extends infer E ? (E extends unknown ? Omit<E, 'event'> : never) : never;

const serverfehler = async (fall: Fall) => handleError({ ...fall, event: anfrage() } as Eingang);

function anfrage() {
	const url = new URL(`http://localhost/bohnen/7?q=${encodeURIComponent(allesGeheime)}`);
	return {
		url,
		route: { id: '/bohnen/[id]' },
		cookies: { get: () => COOKIE, set() {} },
		request: new Request(url, {
			method: 'POST',
			headers: { cookie: `bohnzo_zugang=${COOKIE}`, authorization: `Bearer ${TOKEN}` },
			body: new URLSearchParams({ passwort: GEHEIMNISSE.HAUSHALTSPASSWORT })
		})
	} as unknown as Eingang['event'];
}

function aufnehmen() {
	meldungenStarten((optionen) =>
		createTransport(optionen, async ({ body }) => {
			umschlaege.push(typeof body === 'string' ? body : Buffer.from(body).toString());
			return { statusCode: 200 };
		})
	);
}

function geloggt() {
	return vi.mocked(console.error).mock.calls.map(String);
}

function ereignis(stelle = 0): unknown {
	return JSON.parse(umschlaege[stelle]?.split('\n')[2] ?? '');
}
