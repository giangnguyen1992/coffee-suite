import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from '@playwright/test';
import {
	AKTIV,
	beispielstandLaden,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	temperaturAufDerFellow,
	zurueckkehren
} from './geraete';
import { MCP_SCHLUESSEL } from './passwort';

test('Claude legt einen Tipp ab, er erscheint beim Zurückkehren, und „Probieren“ überträgt ihn', async ({
	browser,
	baseURL,
	request
}) => {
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
	await giangsMilchgetraenkAntippen(page);
	const [{ id: bohneId }] = (await fragen('ueberblick')).offeneBohnen;

	const begruendung = 'Noch kühler, dafür gröber.';
	const eingabe = {
		bohneId,
		getraenk: 'milchgetraenk',
		temperatur: 90,
		mahlgrad: 17.5,
		begruendung
	};
	const { wartet } = await fragen('rezeptVorschlagen', eingabe);
	expect(wartet).toBeNull();
	const tipp = page.getByRole('heading', {
		name: 'Tipp von Claude: 4 °C kühler, Mühle auf 17,5 statt 16'
	});
	await expect(tipp).toBeHidden();
	await zurueckkehren(page);
	await expect(tipp).toBeVisible();
	await expect(page.getByText(begruendung)).toBeVisible();
	expect(await temperaturAufDerFellow(request, baseURL)).toBe(94);

	await page.getByRole('button', { name: 'Probieren' }).click();
	await expect(page.getByText('Neu zum Probieren: 4 °C kühler')).toBeVisible({ timeout: 15_000 });
	await expect(page.getByRole('heading', AKTIV)).toBeVisible();
	await expect(page.getByRole('main')).toContainText(/Mahlgrad\s*17,5\s*von Claude\s*Kaffee rein/);
	await expect(tipp).toBeHidden();
	expect(await temperaturAufDerFellow(request, baseURL)).toBe(90);
	await client.close();
});
