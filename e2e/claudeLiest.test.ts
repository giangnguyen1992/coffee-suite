import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from '@playwright/test';
import { beispielstandLaden, geraetFreischalten } from './geraete';
import { MCP_SCHLUESSEL } from './passwort';

const HOECHSTENS_ZEICHEN = 40_000;
const FAST_VOLL = 38_000;
const VOR_DEM_ERSTEN_SHOT = '2020-01-01';

type Antwort = {
	shots?: { id: string }[];
	bohnen?: { id: number }[];
	zeugnisse?: { bohneId: number }[];
	weitere?: { anzahl: number; ab: number } | null;
};

test('Claude liest über HTTP lange Listen in Stücken, jeden Shot und jede Bohne genau einmal', async ({
	browser,
	baseURL
}) => {
	test.setTimeout(60_000);
	const client = new Client({ name: 'playwright', version: '1.0.0' });
	await client.connect(
		new StreamableHTTPClientTransport(new URL('/mcp', baseURL), {
			requestInit: { headers: { authorization: `Bearer ${MCP_SCHLUESSEL}` } }
		})
	);
	const fragen = async (name: string, eingabe: Record<string, unknown> = {}): Promise<Antwort> => {
		const { content, isError } = await client.callTool({ name, arguments: eingabe });
		const [block] = content;
		const text = block?.type === 'text' ? block.text : '';
		expect(isError, text).toBeFalsy();
		expect(text.length, name).toBeLessThanOrEqual(HOECHSTENS_ZEICHEN);
		const antwort: Antwort = JSON.parse(text);
		if (antwort.weitere) expect(text.length, name).toBeGreaterThan(FAST_VOLL);
		return antwort;
	};
	const allesLesen = async (name: string, eingabe: Record<string, unknown> = {}) => {
		const gelesene: (string | number)[] = [];
		let seiten = 0;
		for (let ab: number | undefined = 0; ab !== undefined; seiten++) {
			const { shots, bohnen, zeugnisse, weitere } = await fragen(name, { ...eingabe, ab });
			gelesene.push(...(shots ?? bohnen ?? []).map(({ id }) => id));
			gelesene.push(...(zeugnisse ?? []).map(({ bohneId }) => bohneId));
			expect(weitere?.ab ?? gelesene.length).toBe(gelesene.length);
			ab = weitere?.ab;
		}
		return { gelesene, verschiedene: new Set(gelesene).size, seiten };
	};
	const page = await geraetFreischalten(browser);

	await beispielstandLaden(page, 'Langer Verlauf');
	const alleShots = Array.from({ length: 500 }, (_, stelle) => stelle);
	const vonHelena = alleShots.filter((stelle) => stelle % 8 === 3);
	const vonGiang = alleShots.filter((stelle) => stelle % 8 !== 3);
	for (const [person, stellen] of [
		['Giang', vonGiang],
		['Helena', vonHelena]
	] as const) {
		const { gelesene } = await allesLesen('verlauf', { person, seit: VOR_DEM_ERSTEN_SHOT });
		expect(gelesene).toEqual(stellen.toReversed().map((stelle) => `lang-${stelle}`));
	}
	for (const name of ['ueberblick', 'shotAnsehen', 'verlauf', 'bohnenSuchen', 'geschmack']) {
		await fragen(name);
	}

	await beispielstandLaden(page, 'Hundert Bohnen');
	for (const [name, eingabe, anzahl] of [
		['bohnenSuchen', {}, 100],
		['geschmack', { alle: true }, 100],
		['geschmack', { alle: true, person: 'Helena' }, 30],
		['verlauf', { seit: VOR_DEM_ERSTEN_SHOT }, 100]
	] as const) {
		const { gelesene, verschiedene } = await allesLesen(name, eingabe);
		expect([gelesene.length, verschiedene], name).toEqual([anzahl, anzahl]);
	}
	expect((await allesLesen('bohnenSuchen')).seiten).toBeGreaterThan(1);
	for (const name of ['ueberblick', 'shotAnsehen', 'geschmack']) await fragen(name);
	await client.close();
});
