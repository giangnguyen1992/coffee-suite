import { createMcpHandler, McpServer, type McpRequestContext } from '@modelcontextprotocol/server';
import { besteVersionWaehlenAnbieten } from './besteVersionWaehlen';
import { bildHochladenAnbieten } from './bildHochladen';
import { bohneSpeichernAnbieten } from './bohneSpeichern';
import { bohnenSuchenAnbieten } from './bohnenSuchen';
import { gemeldet } from './gemeldet';
import { geschmackAnbieten } from './geschmack';
import { mahlgradEintragenAnbieten } from './mahlgradEintragen';
import { mitrueckenVorschlagenAnbieten } from './mitrueckenVorschlagen';
import { rezeptVorschlagenAnbieten } from './rezeptVorschlagen';
import { shotAnsehenAnbieten } from './shotAnsehen';
import { shotEintragenAnbieten } from './shotEintragen';
import { skills } from './skills';
import { startrezeptVorschlagenAnbieten } from './startrezeptVorschlagen';
import { steckbriefSchreibenAnbieten } from './steckbriefSchreiben';
import { ueberblickAnbieten } from './ueberblick';
import { verlaufAnbieten } from './verlauf';
import { zeugnisEintragenAnbieten } from './zeugnisEintragen';

const handler = createMcpHandler(
	gemeldet(({ requestInfo }: McpRequestContext) => {
		if (!requestInfo) throw new Error('Ohne die Anfrage fehlt die Adresse für die Links');
		const adresse = new URL(requestInfo.url).origin;
		const server = new McpServer({ name: 'bohnzo', version: '1.0.0' }, { extensions: [skills] });
		ueberblickAnbieten(server);
		shotAnsehenAnbieten(server);
		verlaufAnbieten(server);
		bohnenSuchenAnbieten(server, adresse);
		geschmackAnbieten(server);
		rezeptVorschlagenAnbieten(server, adresse);
		mitrueckenVorschlagenAnbieten(server, adresse);
		shotEintragenAnbieten(server);
		mahlgradEintragenAnbieten(server);
		besteVersionWaehlenAnbieten(server);
		bohneSpeichernAnbieten(server, adresse);
		bildHochladenAnbieten(server, adresse);
		startrezeptVorschlagenAnbieten(server, adresse);
		zeugnisEintragenAnbieten(server, adresse);
		steckbriefSchreibenAnbieten(server, adresse);
		return server;
	})
);

export function mcpBeantworten(anfrage: Request): Promise<Response> {
	return handler.fetch(anfrage);
}
