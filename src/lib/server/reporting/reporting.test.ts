import { TAG } from '#lib/dauer.ts';
import { createTransport } from '@sentry/node';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { handle, handleError } from '../../../hooks.server';
import { browserErrorSchema, reportBrowserError, reportOnce, startReporting } from './index';

const SECRETS = {
	HAUSHALTSPASSWORT: 'Mokka & "Kännchen" 7\\8/9+1 ☕',
	COOKIE_SCHLUESSEL: 'q0/7Zr+PpXn2sVY5uTgKJ9d1mWc8LhEoRb3iAfQxNe4=',
	MCP_SCHLUESSEL: 'ein-erfundener.MCP~Schluessel_mit+ueber/32=',
	FELLOW_EMAIL: 'kaffee+fellow@example.invalid',
	FELLOW_PASSWORT: 'Tamper\tund\nSieb'
};
const COOKIE = '1798132185417.KHSo0EzrXsKRzF4hwWvh6Wn75BySZ3oWUE9p8qLFp5w';
const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJnaWFuZyJ9.c2lnbmF0dXItYXVzLWRlbS1UZXN0';
const DSN = 'https://d8f9e1a597f811f841a68d9712a7064f@o45116.ingest.de.sentry.io/45116255';

const plainTexts = [...Object.values(SECRETS), COOKIE, TOKEN];
const spellings = plainTexts.flatMap((value) => {
	const json = JSON.stringify(value).slice(1, -1);
	const asciiOnly = json.replace(
		/[^ -~]/g,
		(char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
	);
	const url = encodeURIComponent(value);
	const form = new URLSearchParams({ x: value }).toString().slice(2);
	const lowerDigits = url.replace(/%../g, (byte) => byte.toLowerCase());
	const inPath = new URL(`/${value}`, 'http://localhost').pathname.slice(1);
	return [
		value,
		json,
		asciiOnly,
		JSON.stringify(json).slice(1, -1),
		url,
		form,
		lowerDigits,
		inPath
	];
});
const allSecrets =
	`${spellings.join(' | ')} | Cookie: bohnzo_zugang=${COOKIE}; a=b | ` +
	`authorization: Bearer opakes-Token-4711 | {"cookie":"bohnzo_zugang=${COOKIE}"}`;

let envelopes: string[];

beforeEach(() => {
	for (const [name, value] of Object.entries(SECRETS)) vi.stubEnv(name, value);
	vi.stubEnv('SENTRY_DSN', DSN);
	vi.spyOn(console, 'error').mockImplementation(() => {});
	envelopes = [];
	record();
});
afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	startReporting();
});

test('only the unexpected is reported, and a secret is never in the envelope or in the log', async () => {
	const cause = new RangeError(`Mahlgrad kaputt: ${allSecrets}`);
	const error = new TypeError(`Shot kaputt: ${allSecrets}`, { cause });
	await serverError({ kind: 'unknown', error });
	expect(envelopes).toHaveLength(1);
	expect(sentEvent()).toMatchObject({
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
		kind: 'TypeError',
		text: `Im Browser: ${allSecrets}`,
		stack: `antippen@https://bohnzo.giangnguyen.de/_app/start.js:7:42\n${allSecrets}`,
		path: `/bohnen/7?passwort=${encodeURIComponent(SECRETS.HAUSHALTSPASSWORT)}`,
		version: 'a1b2c3'
	};
	reportBrowserError(browserErrorSchema.parse(browser));
	const atTheEnd = `${'x'.repeat(9_990)}${SECRETS.COOKIE_SCHLUESSEL}`.slice(0, 10_000);
	reportBrowserError(browserErrorSchema.parse({ ...browser, text: atTheEnd }));
	expect(envelopes).toHaveLength(3);
	expect(envelopes[2]).not.toContain(SECRETS.COOKIE_SCHLUESSEL.slice(0, 10));
	expect(sentEvent(1)).toMatchObject({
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

	const logText = logged().join('\n');
	expect(logText).toMatch(/^TypeError: Shot kaputt: █ \| █.*\n +at .*reporting\.test\.ts/);
	expect(logText).toMatch(
		/^Cause: RangeError: Mahlgrad kaputt: █ \| █.*\n +at .*reporting\.test\.ts/m
	);
	for (const text of [...envelopes, logText]) {
		for (const secret of [...spellings, 'opakes-Token']) {
			expect(text).not.toContain(secret);
			expect(text).not.toContain(JSON.stringify(secret).slice(1, -1));
		}
	}

	const locked = await handle({
		event: { ...requestEvent(), isRemoteRequest: true },
		resolve: async () => {
			reportBrowserError(browser);
			return new Response();
		}
	});
	expect(locked.status).toBe(401);
	expect(() => browserErrorSchema.parse({ ...browser, cookie: COOKIE })).toThrow();
	await serverError({ kind: 'framework', error: { status: 404, message: 'Not Found' } });
	await serverError({ kind: 'app', error: { status: 401, message: 'Gesperrt' } });
	await serverError({ kind: 'validation', error: { status: 400, message: 'x' }, issues: [] });
	expect(envelopes).toHaveLength(3);

	vi.stubEnv('SENTRY_DSN', undefined);
	record();
	await serverError({ kind: 'unknown', error });
	reportBrowserError(browser);
	expect(envelopes).toHaveLength(3);
});

test('the same error gets through once and only again after it stayed away for 24 hours', () => {
	const START = Date.UTC(2026, 11, 25, 3);
	const backupError = (timestamp: string, reason = 'fehlt') =>
		new Error('Kopie misslungen', { cause: new RangeError(`naechtlich-${timestamp} ${reason}`) });
	const getsThrough = (error: unknown, now: number, context = { location: '/mcp' }) => {
		const before = logged().length;
		reportOnce(error, context, now);
		expect(envelopes).toHaveLength(logged().length);
		return logged().length > before;
	};

	expect(getsThrough(backupError('2026-12-25T03-00-00-000Z'), START)).toBe(true);
	expect(getsThrough(backupError('2026-12-25T04-00-00-000Z'), START + 1)).toBe(false);
	expect(getsThrough(backupError('2026-12-25T05:00:00.000Z'), START + TAG)).toBe(false);
	expect(getsThrough(backupError('2026-12-25T03-00-00-000Z', 'ist voll'), START + TAG)).toBe(true);
	expect(getsThrough(backupError('2026-12-25T03-00-00-000Z'), START + TAG, { location: '/' })).toBe(
		true
	);
	expect(getsThrough(backupError('2026-12-26T03-00-00-000Z'), START + 2 * TAG - 1)).toBe(false);
	expect(getsThrough(backupError('2026-12-27T03-00-00-000Z'), START + 3 * TAG - 1)).toBe(true);
});

type Input = Parameters<typeof handleError>[0];
type Case = Input extends infer E ? (E extends unknown ? Omit<E, 'event'> : never) : never;

const serverError = async (input: Case) =>
	handleError({ ...input, event: requestEvent() } as Input);

function requestEvent() {
	const url = new URL(`http://localhost/bohnen/7?q=${encodeURIComponent(allSecrets)}`);
	return {
		url,
		route: { id: '/bohnen/[id]' },
		cookies: { get: () => COOKIE, set() {} },
		request: new Request(url, {
			method: 'POST',
			headers: { cookie: `bohnzo_zugang=${COOKIE}`, authorization: `Bearer ${TOKEN}` },
			body: new URLSearchParams({ passwort: SECRETS.HAUSHALTSPASSWORT })
		})
	} as unknown as Input['event'];
}

function record() {
	startReporting((options) =>
		createTransport(options, async ({ body }) => {
			envelopes.push(typeof body === 'string' ? body : Buffer.from(body).toString());
			return { statusCode: 200 };
		})
	);
}

function logged() {
	return vi.mocked(console.error).mock.calls.map(String);
}

function sentEvent(index = 0): unknown {
	return JSON.parse(envelopes[index]?.split('\n')[2] ?? '');
}
