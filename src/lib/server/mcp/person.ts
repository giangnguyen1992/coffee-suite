import { z } from 'zod';
import { personenLesen } from '../rezeptbuch';

const OHNE_GENANNTE_PERSON = 'Giang';

export type Person = ReturnType<typeof personenLesen>[number];

export function personSchema() {
	const personen = personenLesen();
	return z
		.enum(personen.map(({ name }) => name))
		.default(OHNE_GENANNTE_PERSON)
		.transform((genannte): Person => {
			const gemeinte = personen.find(({ name }) => name === genannte);
			if (!gemeinte) throw new Error(`Die Person ${genannte} gibt es nicht`);
			return gemeinte;
		});
}

export function personenname(gesuchtes: string): string {
	const gesuchte = personenLesen().find(({ kuerzel }) => kuerzel === gesuchtes);
	if (!gesuchte) throw new Error(`Die Person ${gesuchtes} gibt es nicht`);
	return gesuchte.name;
}
