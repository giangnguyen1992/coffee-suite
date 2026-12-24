import { isRedirect } from '@sveltejs/kit';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { freischalten } from '#lib/server/zugang/index.ts';
import { handle } from './hooks.server';

type Anfrage = {
	pfad: string;
	route: string | null;
	methode?: string;
	accept?: string;
	art?: 'daten' | 'remote';
};

const seite = { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' };
const remote = { art: 'remote', methode: 'POST' } as const;

const gesperrt: [string, Anfrage, string | 401][] = [
	['Start', { pfad: '/', route: '/', ...seite }, '/'],
	['Start per HEAD', { pfad: '/', route: '/', methode: 'HEAD', ...seite }, '/'],
	[
		'unbekannter Pfad',
		{ pfad: '/bohnen/7?von=claude&x=%26', route: null, ...seite },
		'/bohnen/7?von=claude&x=%26'
	],
	['Datenanfrage', { pfad: '/verlauf?tag=1', route: '/verlauf', art: 'daten' }, '/verlauf?tag=1'],
	['Bild', { pfad: '/bild/7', route: '/bild/[id]', accept: 'image/avif,image/*,*/*;q=0.8' }, 401],
	['Upload', { pfad: '/bild/7', route: '/bild/[id]', methode: 'POST', ...seite }, 401],
	['Remote Function', { pfad: '/_app/remote/a/lesen', route: null, art: 'remote' }, 401],
	['Remote, Route /passwort', { pfad: '/passwort', route: '/passwort', ...remote, ...seite }, 401],
	['Remote, Route /healthz', { pfad: '/healthz', route: '/healthz', ...remote }, 401],
	[
		'Remote-Form über /passwort',
		{ pfad: '/passwort?/remote=a%2Fsenden', route: '/passwort', methode: 'POST', ...seite },
		401
	],
	['Remote, Route /mcp', { pfad: '/mcp', route: '/mcp', ...remote }, 401],
	[
		'Remote-Form über /mcp',
		{ pfad: '/mcp?/remote=a%2Fsenden', route: '/mcp', methode: 'POST' },
		401
	],
	['Datenanfrage an /mcp', { pfad: '/mcp', route: '/mcp', art: 'daten' }, '/mcp']
];

const MCP_SCHLUESSEL = 'ein-erfundener-MCP-Schluessel-mit-ueber-32-Zeichen';

const offen: [string, Anfrage][] = [
	['/passwort', { pfad: '/passwort?ziel=%2F', route: '/passwort', ...seite }],
	['Absenden', { pfad: '/passwort?ziel=%2F', route: '/passwort', methode: 'POST' }],
	['/healthz', { pfad: '/healthz', route: '/healthz' }]
];

beforeEach(() => {
	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-erfundener-Schluessel-mit-ueber-32-Zeichen');
	vi.stubEnv('MCP_SCHLUESSEL', MCP_SCHLUESSEL);
});
afterEach(() => vi.unstubAllEnvs());

test('gesperrt kommt nur durch, was offen ist, auch mit MCP-Schlüssel, freigeschaltet alles', async () => {
	for (const [name, anfrage, erwartet] of gesperrt) {
		const antwort = await schicken(anfrage);
		expect(await schicken(anfrage, { mitSchluessel: true }), name).toEqual(antwort);
		if (erwartet === 401) {
			expect(antwort, name).toEqual({ status: 401, inhalt: '' });
		} else {
			expect(antwort, name).toEqual({
				status: 303,
				ort: `/passwort?ziel=${encodeURIComponent(erwartet)}`
			});
		}
		expect(await schicken(anfrage, { mitCookie: true }), name).toEqual(durchgelassen);
	}

	for (const [name, anfrage] of offen) {
		expect(await schicken(anfrage), name).toEqual(durchgelassen);
	}

	const passwortseite = { pfad: '/passwort?ziel=%2Fbohnen%2F7%3Fvon%3Dclaude', route: '/passwort' };
	expect(await schicken({ ...passwortseite, ...seite }, { mitCookie: true })).toEqual({
		status: 303,
		ort: '/bohnen/7?von=claude'
	});
});

const durchgelassen = { status: 200, inhalt: 'Kaffee' };

async function schicken(anfrage: Anfrage, { mitCookie = false, mitSchluessel = false } = {}) {
	const url = new URL(anfrage.pfad, 'http://localhost');
	const kekse = new Map<string, string>();
	const cookies = {
		get: (name: string) => kekse.get(name),
		set: (name: string, wert: string) => void kekse.set(name, wert)
	};
	if (mitCookie) freischalten(cookies, Date.now());

	const event = {
		url,
		cookies,
		request: new Request(url, {
			method: anfrage.methode ?? 'GET',
			headers: {
				accept: anfrage.accept ?? '*/*',
				...(mitSchluessel && { authorization: `Bearer ${MCP_SCHLUESSEL}` })
			}
		}),
		route: { id: anfrage.route },
		isDataRequest: anfrage.art === 'daten',
		isRemoteRequest: anfrage.art === 'remote'
	};
	try {
		const antwort = await handle({
			event: event as unknown as Parameters<typeof handle>[0]['event'],
			resolve: async () => new Response('Kaffee')
		});
		return { status: antwort.status, inhalt: await antwort.text() };
	} catch (umleitung) {
		if (!isRedirect(umleitung)) throw umleitung;
		return { status: umleitung.status, ort: umleitung.location };
	}
}
