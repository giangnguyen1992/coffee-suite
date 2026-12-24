import { z } from 'zod';
import { FIGUREN, type Figur } from '#lib/figuren.ts';
import { datenbank } from '../datenbank';

export const figurSchema = z.enum(FIGUREN.map(({ figur }) => figur));

const personen = z.array(
	z.object({
		kuerzel: z.string(),
		name: z.string(),
		figur: figurSchema.nullable()
	})
);

export type Person = z.infer<typeof personen>[number];

export function ueberblick(): Person[] {
	return personen.parse(
		datenbank().prepare('SELECT kuerzel, name, figur FROM person ORDER BY id').all()
	);
}

export function figurWaehlen(kuerzel: string, figur: Figur): 'gewaehlt' | 'vergeben' {
	const { changes } = datenbank()
		.prepare('UPDATE OR IGNORE person SET figur = ? WHERE kuerzel = ?')
		.run(figur, kuerzel);
	if (changes > 0) return 'gewaehlt';
	if (!ueberblick().some((person) => person.kuerzel === kuerzel)) {
		throw new Error(`Die Person ${kuerzel} gibt es nicht`);
	}
	return 'vergeben';
}
