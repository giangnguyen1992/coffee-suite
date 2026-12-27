import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

export async function mcpVerbinden(
	beantworten: (anfrage: Request) => Promise<Response>,
	{ schluessel = '', mode = 'auto' }: { schluessel?: string; mode?: 'legacy' | 'auto' } = {}
) {
	const client = new Client({ name: 'test', version: '1.0.0' }, { versionNegotiation: { mode } });
	await client.connect(
		new StreamableHTTPClientTransport(new URL('http://localhost/mcp'), {
			fetch: (url, init) => beantworten(new Request(url, init)),
			requestInit: { headers: { authorization: `Bearer ${schluessel}` } }
		})
	);
	const fragen = async (name: string, eingabe?: Record<string, unknown>) => {
		const { content, isError } = await client.callTool({ name, arguments: eingabe });
		const [block, ...weitere] = content;
		if (block?.type !== 'text' || weitere.length > 0) {
			throw new Error(`${name} antwortet mit ${JSON.stringify(content)}`);
		}
		return isError ? { fehler: block.text } : JSON.parse(block.text);
	};
	return { client, fragen };
}
