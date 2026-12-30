import { z } from 'zod';
import { heutigesGetraenk } from '#lib/getraenke.ts';
import { database } from '../database';
import { packungenVon, rezeptversionen, type Getraenk } from '../rezeptbuch';
import { validShots } from './eligibility';
import { LATEST_FIRST } from './rebuyVerdicts';
import { positionSchema, rebuyVerdictSchema, tasteMap } from './review';

const givenAnswers = z.array(
	z.object({
		beanId: z.number(),
		fruity: positionSchema.shape.fruity.nullable(),
		bold: positionSchema.shape.bold.nullable(),
		rebuyVerdict: rebuyVerdictSchema.nullable()
	})
);

export type ReviewRow = ReturnType<typeof reviewRows>[number];

export function reviewRows({ initial }: { initial: string }) {
	const rows = givenAnswers.parse(
		database()
			.prepare(
				`SELECT bohne_id AS beanId, schokoladig_fruchtig AS fruity, mild_kraeftig AS bold,
					kaufurteil AS rebuyVerdict
				FROM zeugnis
				JOIN person ON person.id = person_id
				JOIN packung ON packung.id = packung_id
				WHERE kuerzel = ? AND coalesce(schokoladig_fruchtig, kaufurteil) IS NOT NULL
				ORDER BY ${LATEST_FIRST}`
			)
			.all(initial)
	);
	const onTheMap = new Map(tasteMap({ initial }).map(({ beanId, position }) => [beanId, position]));
	const perBean = Map.groupBy(rows, ({ beanId }) => beanId);
	return [...perBean].map(([beanId, latestFirst]) => {
		const [givenPosition] = latestFirst.flatMap(({ fruity, bold }) =>
			fruity === null || bold === null ? [] : { fruity, bold }
		);
		return {
			beanId,
			position: onTheMap.get(beanId) ?? givenPosition ?? null,
			rebuyVerdict: latestFirst.find(({ rebuyVerdict }) => rebuyVerdict)?.rebuyVerdict ?? null
		};
	});
}

export function drinkingSummary({ initial, beanId }: { initial: string; beanId: number }) {
	const latestFirst = packungenVon(beanId)
		.flatMap(({ id: bagId }) => validShots({ initial, bagId }))
		.sort((a, b) => b.zeitpunkt.getTime() - a.zeitpunkt.getTime());
	const drink = mostDrunk(latestFirst.map((shot) => heutigesGetraenk(shot.getraenk))) ?? null;
	const best =
		drink &&
		rezeptversionen({ kuerzel: initial, bohneId: beanId, getraenk: drink }).find(
			({ istBeste }) => istBeste
		);
	return { shots: latestFirst.length, drink, best: best ?? null };
}

function mostDrunk(latestFirst: Getraenk[]): Getraenk | undefined {
	const count = (drink: Getraenk) => latestFirst.filter((one) => one === drink).length;
	return latestFirst.toSorted((a, b) => count(b) - count(a))[0];
}
