import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { FIGUREN } from '#lib/figuren.ts';
import { ueberblick } from '../rezeptbuch';
import { gemeldet } from './gemeldet';

const OHNE_GENANNTE_PERSON = 'Giang';

export function ueberblickAnbieten(server: McpServer): void {
	const personen = ueberblick();

	server.registerTool(
		'ueberblick',
		{
			description:
				'Liest, was Bohnzo über eine Person weiß. Bisher ist das nur ihre Figur. ' +
				'Bohnen, Rezepte, Duelle und Shots kommen später dazu, erfinde dazu nichts. ' +
				'Ohne genannte Person ist Giang gemeint.',
			inputSchema: z.strictObject({
				person: z.enum(personen.map(({ name }) => name)).default(OHNE_GENANNTE_PERSON)
			}),
			annotations: { readOnlyHint: true }
		},
		gemeldet(({ person }) => {
			const gemeint = personen.find(({ name }) => name === person);
			if (!gemeint) throw new Error(`Die Person ${person} gibt es nicht`);
			const figur = FIGUREN.find((eine) => eine.figur === gemeint.figur)?.name ?? null;
			return { content: [{ type: 'text', text: JSON.stringify({ person, figur }) }] };
		})
	);
}
