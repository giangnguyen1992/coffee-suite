import { createMcpHandler, McpServer, type McpRequestContext } from '@modelcontextprotocol/server';
import { bohnenSuchenAnbieten } from './bohnenSuchen';
import { gemeldet } from './gemeldet';
import { geschmackAnbieten } from './geschmack';
import { shotAnsehenAnbieten } from './shotAnsehen';
import { skills } from './skills';
import { ueberblickAnbieten } from './ueberblick';
import { verlaufAnbieten } from './verlauf';

const handler = createMcpHandler(
	gemeldet(({ requestInfo }: McpRequestContext) => {
		if (!requestInfo) throw new Error('Ohne die Anfrage fehlt die Adresse für die Links');
		const server = new McpServer({ name: 'bohnzo', version: '1.0.0' }, { extensions: [skills] });
		ueberblickAnbieten(server);
		shotAnsehenAnbieten(server);
		verlaufAnbieten(server);
		bohnenSuchenAnbieten(server, new URL(requestInfo.url).origin);
		geschmackAnbieten(server);
		return server;
	})
);

export function mcpBeantworten(anfrage: Request): Promise<Response> {
	return handler.fetch(anfrage);
}
