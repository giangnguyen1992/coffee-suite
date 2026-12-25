import { readFileSync } from 'node:fs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { SkillsClient } from '@modelcontextprotocol/client/ext/skills';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '#lib/server/datenbank/index.ts';
import { figurWaehlen } from '#lib/server/rezeptbuch/index.ts';
import { freischalten } from '#lib/server/zugang/index.ts';
import { handle } from '../../hooks.server';
import { fallback } from './+server';

const PASSWORT = 'Bohnenkaffee';
const SCHLUESSEL = 'q0/7Zr+PpXn2sVY5uTgKJ9d1mWc8LhEoRb3iAfQxNe4=';

beforeEach(async () => {
	vi.stubEnv('HAUSHALTSPASSWORT', PASSWORT);
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-erfundener-Schluessel-mit-ueber-32-Zeichen');
	vi.stubEnv('MCP_SCHLUESSEL', SCHLUESSEL);
	await datenbankStarten(':memory:');
	figurWaehlen('G', 'bohne');
});
afterEach(() => {
	datenbank().close();
	vi.unstubAllEnvs();
});

test.for([
	['2025-11-25', 'legacy'],
	['2026-07-28', 'auto']
] as const)(
	'ein Client mit Protokoll %s liest den Überblick und den Skill barista, der nur angemeldete Tools nennt',
	async ([version, mode]) => {
		const client = new Client({ name: 'test', version: '1.0.0' }, { versionNegotiation: { mode } });
		await client.connect(
			new StreamableHTTPClientTransport(new URL('http://localhost/mcp'), {
				fetch: (url, init) => schicken(new Request(url, init)),
				requestInit: { headers: { authorization: `Bearer ${SCHLUESSEL}` } }
			})
		);
		expect(client.getNegotiatedProtocolVersion()).toBe(version);

		const { tools } = await client.listTools();
		expect(tools).toMatchObject([
			{
				name: 'ueberblick',
				annotations: { readOnlyHint: true },
				inputSchema: { properties: { person: { enum: ['Giang', 'Helena'] } } }
			}
		]);
		expect(tools[0]?.inputSchema.required ?? []).toEqual([]);

		const ueberblick = async (eingabe?: Record<string, unknown>) => {
			const { content, isError } = await client.callTool({
				name: 'ueberblick',
				arguments: eingabe
			});
			expect(content).toEqual([{ type: 'text', text: expect.any(String) }]);
			const [block] = content;
			const text = block?.type === 'text' ? block.text : '';
			return isError ? { fehler: text } : JSON.parse(text);
		};
		expect(await ueberblick()).toEqual({ person: 'Giang', figur: 'Bohne' });
		expect(await ueberblick({})).toEqual({ person: 'Giang', figur: 'Bohne' });
		expect(await ueberblick({ person: 'Helena' })).toEqual({ person: 'Helena', figur: null });
		figurWaehlen('H', 'tropfen');
		expect(await ueberblick({ person: 'Helena' })).toEqual({
			person: 'Helena',
			figur: 'Milchtropfen'
		});
		for (const falsch of [
			{ person: 'Helen' },
			{ person: null },
			{ person: '' },
			{ persn: 'Helena' }
		]) {
			expect(await ueberblick(falsch), JSON.stringify(falsch)).toEqual({
				fehler: expect.not.stringMatching(/Bohne|Milchtropfen/)
			});
		}

		const skills = new SkillsClient(client);
		const { skills: liste } = await skills.list();
		expect(liste).toMatchObject([
			{ uri: 'skill://barista/SKILL.md', frontmatter: { name: 'barista' } }
		]);
		const { skill } = await skills.get('skill://barista/SKILL.md');
		expect(skill).toEqual(liste[0]);
		const { bytes } = await skills.read(skill);
		expect(Buffer.from(bytes)).toEqual(readFileSync('src/lib/server/mcp/skills/barista/SKILL.md'));

		const genannt = toolNamen(new TextDecoder().decode(bytes));
		const angemeldet = tools.map(({ name }) => name);
		expect(genannt).toContain('ueberblick');
		expect(genannt.filter((name) => !angemeldet.includes(name))).toEqual([]);
	}
);

test('/mcp antwortet nur mit dem MCP-Schlüssel, ein freigeschaltetes Gerät hilft nicht', async () => {
	const anfragen = (methode: string, authorization?: string, mitCookie = false) =>
		schicken(
			new Request('http://localhost/mcp', {
				method: methode,
				headers: {
					accept: 'application/json, text/event-stream',
					'content-type': 'application/json',
					...(authorization !== undefined && { authorization })
				},
				body:
					methode === 'POST'
						? JSON.stringify({
								jsonrpc: '2.0',
								id: 1,
								method: 'tools/call',
								params: { name: 'ueberblick', arguments: {} }
							})
						: undefined
			}),
			{ mitCookie }
		);

	for (const [methode, status] of [
		['POST', 200],
		['GET', 405],
		['DELETE', 405]
	] as const) {
		for (const [authorization, mitCookie] of [
			[undefined],
			[undefined, true],
			[''],
			['Bearer'],
			[`Bearer ${SCHLUESSEL.replace('q', 'Q')}`],
			[`Bearer ${SCHLUESSEL.slice(0, -1)}`],
			[`Bearer ${SCHLUESSEL}=`],
			[SCHLUESSEL],
			[`Bearer ${PASSWORT}`],
			[`Bearer ${PASSWORT}`, true]
		] as const) {
			const antwort = await anfragen(methode, authorization, mitCookie);
			expect(antwort.status, `${methode} ${authorization}`).toBe(401);
			expect(await antwort.text(), `${methode} ${authorization}`).toBe('');
		}
		for (const schema of ['Bearer', 'bearer']) {
			const antwort = await anfragen(methode, `${schema} ${SCHLUESSEL}`);
			expect(antwort.status, `${methode} ${schema}`).toBe(status);
			const inhalt = await antwort.text();
			if (methode === 'POST') expect(inhalt).toContain('Giang');
		}
	}
});

function toolNamen(text: string): string[] {
	const inBackticks = [...text.matchAll(/`([^`]+)`/g)].map(([, name = '']) => name);
	const zusammengesetzt = text.match(/[\p{L}\p{N}_]*(?:_|(?<=[\p{L}\p{N}])\p{Lu})[\p{L}\p{N}_]*/gu);
	return [...inBackticks, ...(zusammengesetzt ?? [])];
}

async function schicken(request: Request, { mitCookie = false } = {}): Promise<Response> {
	const kekse = new Map<string, string>();
	const cookies = {
		get: (name: string) => kekse.get(name),
		set: (name: string, wert: string) => void kekse.set(name, wert)
	};
	if (mitCookie) freischalten(cookies, Date.now());

	const event = {
		url: new URL(request.url),
		cookies,
		request,
		route: { id: '/mcp' },
		isDataRequest: false,
		isRemoteRequest: false
	};
	return handle({
		event: event as unknown as Parameters<typeof handle>[0]['event'],
		resolve: async (ereignis) => fallback(ereignis as Parameters<typeof fallback>[0])
	});
}
