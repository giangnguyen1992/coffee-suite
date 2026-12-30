import { createTransport } from '@sentry/node';
import { isRedirect } from '@sveltejs/kit';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { meldungenStarten } from '#lib/server/reporting/index.ts';
import { actions } from './+page.server';

beforeEach(() => {
	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-erfundener-Schluessel-mit-ueber-32-Zeichen');
});
afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	meldungenStarten();
});

test('nach dem richtigen Passwort führt ein fremdes Ziel auf den Start', async () => {
	for (const fremd of ['//evil.de', '/\\evil.de', 'https://evil.de', '/.//evil.de']) {
		expect(await absenden(fremd), fremd).toBe('/');
	}
	expect(await absenden('/bohnen/7?von=claude')).toBe('/bohnen/7?von=claude');
});

test('ein unlesbares Formular ergibt 400, zählt nicht als Versuch und wird nicht gemeldet', async () => {
	vi.stubEnv('SENTRY_DSN', 'https://d8f9e1a597f8@o45116.ingest.de.sentry.io/45116255');
	const imLog = vi.spyOn(console, 'error').mockImplementation(() => {});
	const senden = vi.fn(async () => ({ statusCode: 200 }));
	meldungenStarten((optionen) => createTransport(optionen, senden));
	const abgebrochen = () => new ReadableStream({ pull: (strom) => strom.error(new Error('Weg')) });

	for (const [art, body] of [
		['multipart/form-data', 'kaputt'],
		['multipart/form-data', undefined],
		['text/plain', 'passwort=Bohnenkaffee'],
		['application/x-www-form-urlencoded', abgebrochen()],
		['multipart/form-data; boundary=x', abgebrochen()]
	] as const) {
		const init = { method: 'POST', headers: { 'content-type': art }, body, duplex: 'half' };
		expect(await absenden('/', init), art).toMatchObject({
			status: 400,
			data: { result: 'unreadable' }
		});
	}
	expect(await absenden('/', { method: 'POST', body: new FormData() })).toMatchObject({
		status: 400,
		data: { result: 'wrong' }
	});
	expect(imLog).not.toHaveBeenCalled();
	expect(senden).not.toHaveBeenCalled();
});

async function absenden(
	ziel: string,
	init: RequestInit = { method: 'POST', body: new URLSearchParams({ passwort: 'Bohnenkaffee' }) }
) {
	const url = new URL(`http://localhost/passwort?ziel=${encodeURIComponent(ziel)}`);
	const event = {
		url,
		cookies: { set() {} },
		request: new Request(url, init)
	};
	try {
		return await actions.default(event as unknown as Parameters<typeof actions.default>[0]);
	} catch (umleitung) {
		if (!isRedirect(umleitung)) throw umleitung;
		return umleitung.location;
	}
}
