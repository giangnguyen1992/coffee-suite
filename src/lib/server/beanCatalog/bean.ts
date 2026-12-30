import { z } from 'zod';
import { database } from '../database';
import { jsonFromText, sourceSchema, timestampFromText, yesNo } from '../database/columns';
import { hatShots } from '../rezeptbuch';
import { detailsSchema, pastelColorSchema } from './details';

const { tastingNotes, origin } = detailsSchema.shape;

export const storedDetails = detailsSchema.extend({
	isDecaf: yesNo,
	tastingNotes: jsonFromText(tastingNotes),
	origin: jsonFromText(origin),
	pastelColor: pastelColorSchema
});

const storedBean = storedDetails.extend({
	source: sourceSchema,
	createdAt: timestampFromText
});

const createdBeans = z.array(
	z.object({ id: z.number(), name: z.string(), createdAt: timestampFromText })
);

export const ORIGIN = `(
	SELECT json_group_array(land ORDER BY rowid) FROM bohne_land WHERE bohne_id = bohne.id
) AS origin`;

export type Bean = NonNullable<ReturnType<typeof bean>>;

export function bean(id: number) {
	const row = database()
		.prepare(
			`SELECT name, roestgrad AS roastLevel, roesterei AS roaster, arabica_anteil AS arabicaShare,
				entkoffeiniert AS isDecaf, geschmackswoerter AS tastingNotes, shoplink AS shopLink,
				pastellfarbe AS pastelColor, aufbereitung AS processing, region, varietaet AS variety,
				anbauhoehe AS altitude, quelle AS source, angelegt_am AS createdAt,
				${ORIGIN}
			FROM bohne WHERE id = ?`
		)
		.get(id);
	return row ? { ...storedBean.parse(row), hasShots: hatShots(id) } : null;
}

export function beansFromClaude({ beanId, limit }: { beanId?: number; limit: number }) {
	return createdBeans.parse(
		database()
			.prepare(
				`SELECT id, name, angelegt_am AS createdAt FROM bohne
				WHERE quelle = 'claude' AND id = coalesce(?, id)
				ORDER BY angelegt_am DESC, id DESC LIMIT ?`
			)
			.all(beanId ?? null, limit)
	);
}
