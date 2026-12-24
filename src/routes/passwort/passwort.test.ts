import { isRedirect } from '@sveltejs/kit';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { actions } from './+page.server';

afterEach(() => vi.unstubAllEnvs());

test('nach dem richtigen Passwort führt ein fremdes Ziel auf den Start', async () => {
	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-erfundener-Schluessel-mit-ueber-32-Zeichen');

	for (const fremd of ['//evil.de', '/\\evil.de', 'https://evil.de', '/.//evil.de']) {
		expect(await absenden(fremd), fremd).toBe('/');
	}
	expect(await absenden('/bohnen/7?von=claude')).toBe('/bohnen/7?von=claude');
});

async function absenden(ziel: string) {
	const url = new URL(`http://localhost/passwort?ziel=${encodeURIComponent(ziel)}`);
	const event = {
		url,
		cookies: { set() {} },
		request: new Request(url, {
			method: 'POST',
			body: new URLSearchParams({ passwort: 'Bohnenkaffee' })
		})
	};
	try {
		return await actions.default(event as unknown as Parameters<typeof actions.default>[0]);
	} catch (umleitung) {
		if (!isRedirect(umleitung)) throw umleitung;
		return umleitung.location;
	}
}
