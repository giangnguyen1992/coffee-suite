import { z } from 'zod';
import { datenbank } from '../datenbank';

const offene = z.array(
	z.object({ id: z.number(), name: z.string(), roesterei: z.string().nullable() })
);

export type OffeneBohne = z.infer<typeof offene>[number];

export function offeneBohnen(): OffeneBohne[] {
	return offene.parse(
		datenbank()
			.prepare(
				`SELECT bohne.id, name, roesterei
				FROM packung JOIN bohne ON bohne.id = bohne_id
				WHERE geoeffnet_am IS NOT NULL AND leer_am IS NULL
				ORDER BY geoeffnet_am DESC, packung.id DESC`
			)
			.all()
	);
}

export function bohnenname(id: number): string | null {
	const name = datenbank().prepare('SELECT name FROM bohne WHERE id = ?').pluck().get(id);
	return name === undefined ? null : z.string().parse(name);
}
