import { z } from 'zod';
import { database } from '../database';
import { timestampFromText, yesNo } from '../database/columns';
import { mayAnswer } from './eligibility';
import { rebuyVerdictSchema } from './review';

export const LATEST_FIRST = 'geoeffnet_am DESC, packung.id DESC';

const answerable = z.array(
	z.object({
		beanId: z.number(),
		initial: z.string(),
		bagId: z.number(),
		emptyAt: timestampFromText.nullable(),
		hasAnswered: yesNo,
		rebuyVerdict: rebuyVerdictSchema.nullable()
	})
);

type Answerable = z.infer<typeof answerable>[number];

export function dreamBeans({ initial }: { initial: string }): number[] {
	return z.array(z.number()).parse(
		database()
			.prepare(
				`SELECT bohne_id FROM (
					SELECT bohne_id, kaufurteil, row_number() OVER (
						PARTITION BY bohne_id ORDER BY ${LATEST_FIRST}
					) AS rank
					FROM zeugnis
					JOIN person ON person.id = person_id
					JOIN packung ON packung.id = packung_id
					WHERE kuerzel = ? AND kaufurteil IS NOT NULL
				)
				WHERE rank <= 2
				GROUP BY bohne_id HAVING sum(kaufurteil = 'immer-wieder') = 2`
			)
			.pluck()
			.all(initial)
	);
}

export function rebuyVerdicts(beanId: number | null = null) {
	const rows = answerable.parse(
		database()
			.prepare(
				`SELECT bohne_id AS beanId, kuerzel AS initial, packung.id AS bagId, leer_am AS emptyAt,
					coalesce(schokoladig_fruchtig, kaufurteil) IS NOT NULL AS hasAnswered,
					kaufurteil AS rebuyVerdict
				FROM packung
				CROSS JOIN person
				LEFT JOIN zeugnis ON packung_id = packung.id AND person_id = person.id
				WHERE geoeffnet_am IS NOT NULL AND bohne_id = coalesce(?, bohne_id)
				ORDER BY person.id, ${LATEST_FIRST}`
			)
			.all(beanId)
	);
	const perBean = Map.groupBy(rows, (row) => row.beanId);
	const initials = new Set(rows.map(({ initial }) => initial));
	const dreamBeansOf = new Map([...initials].map((initial) => [initial, dreamBeans({ initial })]));
	return [...perBean].flatMap(([beanId, bags]) => {
		const perPerson = Map.groupBy(bags, ({ initial }) => initial);
		const persons = [...perPerson].flatMap(([initial, own]) => {
			const verdict = judgeLatest(own);
			const isDreamBean = dreamBeansOf.get(initial)?.includes(beanId) ?? false;
			return verdict ? { initial, ...verdict, isDreamBean } : [];
		});
		return persons.length > 0 ? { beanId, persons } : [];
	});
}

function judgeLatest(latestFirst: Answerable[]) {
	const shown = latestFirst.find((bag) => mayAnswer(bag, bag, bag.hasAnswered));
	if (!shown) return null;
	const { bagId, rebuyVerdict } = shown;
	const earlier = latestFirst.find((bag) => bag.rebuyVerdict)?.rebuyVerdict ?? null;
	return { bagId, rebuyVerdict, previousVerdict: rebuyVerdict ? null : earlier };
}
