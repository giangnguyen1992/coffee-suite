import type { RequestHandler } from '@sveltejs/kit';
import { mcpBeantworten } from '#lib/server/mcp/index.ts';
import { hatMcpSchluessel } from '#lib/server/access/index.ts';

export const fallback: RequestHandler = ({ request }) => {
	if (!hatMcpSchluessel(request)) return new Response(null, { status: 401 });
	return mcpBeantworten(request);
};
