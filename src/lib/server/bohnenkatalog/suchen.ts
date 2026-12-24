import { z } from 'zod';
import { datenbank } from '../datenbank';
import { gespeicherteAngaben, HERKUNFT } from './bohne';

const gefundene = z.array(
	gespeicherteAngaben
		.pick({
			name: true,
			roesterei: true,
			roestgrad: true,
			geschmackswoerter: true,
			herkunft: true,
			pastellfarbe: true
		})
		.extend({
			id: z.number(),
			zustand: z.enum(['offen', 'im-schrank', 'getrunken']),
			imSchrank: z.number()
		})
);

export type Gefundene = z.infer<typeof gefundene>[number];

export function suchen(): Gefundene[] {
	return gefundene.parse(
		datenbank()
			.prepare(
				`SELECT bohne.id, name, roesterei, roestgrad, geschmackswoerter, pastellfarbe, ${HERKUNFT},
					CASE
						WHEN offen_seit IS NOT NULL THEN 'offen'
						WHEN im_schrank_seit IS NOT NULL THEN 'im-schrank'
						ELSE 'getrunken'
					END AS zustand,
					coalesce(im_schrank, 0) AS imSchrank
				FROM bohne LEFT JOIN (
					SELECT bohne_id,
						max(geoeffnet_am) FILTER (WHERE leer_am IS NULL) AS offen_seit,
						max(angelegt_am) FILTER (WHERE geoeffnet_am IS NULL AND leer_am IS NULL)
							AS im_schrank_seit,
						count(*) FILTER (WHERE geoeffnet_am IS NULL AND leer_am IS NULL) AS im_schrank,
						max(leer_am) AS leer_seit
					FROM packung GROUP BY bohne_id
				) ON bohne_id = bohne.id
				ORDER BY coalesce(offen_seit, im_schrank_seit, leer_seit) DESC, bohne.id DESC`
			)
			.all()
	);
}
