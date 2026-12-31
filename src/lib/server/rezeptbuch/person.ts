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

export function personenLesen() {
	return personen.parse(
		datenbank().prepare('SELECT kuerzel, name, figur FROM person ORDER BY id').all()
	);
}

export function personVerlangen(kuerzel: string): void {
	if (!personenLesen().some((person) => person.kuerzel === kuerzel)) {
		throw new Error(`Die Person ${kuerzel} gibt es nicht`);
	}
}

export function figurWaehlen(kuerzel: string, figur: Figur): 'gewaehlt' | 'vergeben' {
	const { changes } = datenbank()
		.prepare('UPDATE OR IGNORE person SET figur = ? WHERE kuerzel = ?')
		.run(figurSchema.parse(figur), kuerzel);
	if (changes > 0) return 'gewaehlt';
	personVerlangen(kuerzel);
	return 'vergeben';
}
