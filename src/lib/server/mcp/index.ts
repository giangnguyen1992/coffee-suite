import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { gemeldet } from './gemeldet';
import { skills } from './skills';
import { ueberblickAnbieten } from './ueberblick';

const handler = createMcpHandler(
	gemeldet(() => {
		const server = new McpServer({ name: 'bohnzo', version: '1.0.0' }, { extensions: [skills] });
		ueberblickAnbieten(server);
		return server;
	})
);

export function mcpBeantworten(anfrage: Request): Promise<Response> {
	return handler.fetch(anfrage);
}
