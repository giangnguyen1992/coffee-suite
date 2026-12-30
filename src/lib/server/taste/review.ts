import { z } from 'zod';
import { database } from '../database';
import { sourceSchema, timestampFromText, yesNo } from '../database/columns';

const share = z.number().min(0).max(1);

export const positionSchema = z.object({ fruity: share, bold: share });
export const rebuyVerdictSchema = z.enum(['immer-wieder', 'gern-mal', 'nicht-nochmal']);

export type Position = z.infer<typeof positionSchema>;
export type RebuyVerdict = z.infer<typeof rebuyVerdictSchema>;
export type ReviewKey = { initial: string; bagId: number };
export type Review = z.infer<typeof storedReview>;
export type Bag = z.infer<typeof storedBag>;

export const COMPLETE = `(
	schokoladig_fruchtig IS NOT NULL AND mild_kraeftig IS NOT NULL AND kaufurteil IS NOT NULL
)`;

const POSITION_FROM_CLAUDE = "(quelle = 'claude' AND schokoladig_fruchtig IS NOT NULL)";
const VERDICT_FROM_CLAUDE = "(kaufurteil_quelle IS 'claude')";

const storedReview = z
	.object({
		fruity: share.nullable(),
		bold: share.nullable(),
		rebuyVerdict: rebuyVerdictSchema.nullable(),
		source: sourceSchema,
		rebuyVerdictSource: sourceSchema.nullable(),
		wasPostponed: yesNo,
		isAsked: yesNo
	})
	.transform(withPosition);

const placedReviews = z.array(
	z
		.object({
			bagId: z.number(),
			beanId: z.number(),
			bean: z.string(),
			fruity: share,
			bold: share,
			rebuyVerdict: rebuyVerdictSchema
		})
		.transform(({ fruity, bold, ...bean }) => ({ ...bean, position: { fruity, bold } }))
);

const claudesReviews = z.array(
	z
		.object({
			initial: z.string(),
			bagId: z.number(),
			beanId: z.number(),
			fruity: share.nullable(),
			bold: share.nullable(),
			rebuyVerdict: rebuyVerdictSchema.nullable(),
			changedAt: timestampFromText
		})
		.transform(withPosition)
);

const storedBag = z.object({ beanId: z.number(), emptyAt: timestampFromText.nullable() });

function withPosition<Answer extends { fruity: number | null; bold: number | null }>({
	fruity,
	bold,
	...answer
}: Answer) {
	const position = fruity === null || bold === null ? null : { fruity, bold };
	return { position, ...answer };
}

export function reviewsFromClaude({ beanId, limit }: { beanId?: number; limit: number }) {
	return claudesReviews.parse(
		database()
			.prepare(
				`SELECT kuerzel AS initial, packung_id AS bagId, bohne_id AS beanId,
					iif(${POSITION_FROM_CLAUDE}, schokoladig_fruchtig, NULL) AS fruity,
					iif(${POSITION_FROM_CLAUDE}, mild_kraeftig, NULL) AS bold,
					iif(${VERDICT_FROM_CLAUDE}, kaufurteil, NULL) AS rebuyVerdict,
					geaendert_am AS changedAt
				FROM zeugnis
				JOIN person ON person.id = person_id
				JOIN packung ON packung.id = packung_id
				WHERE (${POSITION_FROM_CLAUDE} OR ${VERDICT_FROM_CLAUDE}) AND bohne_id = coalesce(?, bohne_id)
				ORDER BY geaendert_am DESC LIMIT ?`
			)
			.all(beanId ?? null, limit)
	);
}

export function readReview({ initial, bagId }: ReviewKey): Review | null {
	const row = database()
		.prepare(
			`SELECT schokoladig_fruchtig AS fruity, mild_kraeftig AS bold, kaufurteil AS rebuyVerdict,
				quelle AS source, kaufurteil_quelle AS rebuyVerdictSource,
				spaeter_gesagt AS wasPostponed, wird_gefragt AS isAsked
			FROM zeugnis JOIN person ON person.id = person_id
			WHERE kuerzel = ? AND packung_id = ?`
		)
		.get(initial, bagId);
	return row ? storedReview.parse(row) : null;
}

export function readBag(bagId: number): Bag | null {
	const row = database()
		.prepare('SELECT bohne_id AS beanId, leer_am AS emptyAt FROM packung WHERE id = ?')
		.get(bagId);
	return row ? storedBag.parse(row) : null;
}

export function hasAnswered(review: Review | null): boolean {
	return review !== null && (review.position ?? review.rebuyVerdict) !== null;
}

export function isComplete(review: Pick<Review, 'position' | 'rebuyVerdict'> | null): boolean {
	return review !== null && review.position !== null && review.rebuyVerdict !== null;
}

export function tasteMap({
	initial,
	withoutBagId = null
}: {
	initial: string;
	withoutBagId?: number | null;
}) {
	const completeReviews = placedReviews.parse(
		database()
			.prepare(
				`SELECT packung.id AS bagId, bohne_id AS beanId, bohne.name AS bean,
					schokoladig_fruchtig AS fruity, mild_kraeftig AS bold, kaufurteil AS rebuyVerdict
				FROM zeugnis
				JOIN person ON person.id = person_id
				JOIN packung ON packung.id = packung_id
				JOIN bohne ON bohne.id = bohne_id
				WHERE kuerzel = ? AND packung.id IS NOT ? AND ${COMPLETE}
				ORDER BY geoeffnet_am DESC, packung.id DESC`
			)
			.all(initial, withoutBagId)
	);
	const latest = new Map(completeReviews.toReversed().map((one) => [one.beanId, one]));
	return completeReviews.filter((one) => latest.get(one.beanId) === one);
}
