import { z } from 'zod';
import { database } from '../database';
import { timestampFromText, yesNo } from '../database/columns';
import { hasValidShots } from './eligibility';
import { COMPLETE, type ReviewKey } from './review';

const openReviewList = z.array(
	z.object({
		bagId: z.number(),
		beanId: z.number(),
		bean: z.string(),
		emptyAt: timestampFromText,
		isComplete: yesNo,
		wasPostponed: yesNo
	})
);

export type OpenReview = z.infer<typeof openReviewList>[number];

export function openReviews({ initial }: { initial: string }): OpenReview[] {
	return readOpenReviews(initial);
}

export function postpone({
	initial,
	bagId,
	doesNotRemember,
	now
}: ReviewKey & { doesNotRemember: boolean; now: Date }): 'asks-again' | 'ended' | 'closed' {
	return database()
		.transaction(() => {
			const [openReview] = readOpenReviews(initial, bagId);
			if (!openReview) return 'closed';
			if (doesNotRemember && openReview.wasPostponed) {
				endQuestion({ initial, bagId });
				return 'ended';
			}
			database()
				.prepare(
					`INSERT INTO zeugnis (person_id, packung_id, spaeter_gesagt, wird_gefragt, quelle,
						geaendert_am)
					SELECT id, @bagId, 1, 1, 'app', @at FROM person WHERE kuerzel = @initial
					ON CONFLICT DO UPDATE SET spaeter_gesagt = 1`
				)
				.run({ initial, bagId, at: now.toISOString() });
			return 'asks-again';
		})
		.immediate();
}

export function endQuestion({ initial, bagId }: ReviewKey): void {
	database()
		.prepare(
			`UPDATE zeugnis SET wird_gefragt = 0
			WHERE packung_id = ? AND person_id = (SELECT id FROM person WHERE kuerzel = ?)`
		)
		.run(bagId, initial);
}

function readOpenReviews(initial: string, bagId: number | null = null): OpenReview[] {
	const rows = database()
		.prepare(
			`SELECT packung.id AS bagId, bohne_id AS beanId, bohne.name AS bean, leer_am AS emptyAt,
				${COMPLETE} AS isComplete, coalesce(spaeter_gesagt, 0) AS wasPostponed
			FROM packung
			JOIN bohne ON bohne.id = bohne_id
			LEFT JOIN zeugnis ON packung_id = packung.id
				AND person_id = (SELECT id FROM person WHERE kuerzel = @initial)
			WHERE leer_am IS NOT NULL AND coalesce(wird_gefragt, 1) = 1
				AND packung.id = coalesce(@bagId, packung.id)
			ORDER BY leer_am DESC, packung.id DESC`
		)
		.all({ initial, bagId });
	return openReviewList
		.parse(rows)
		.filter((openReview) => hasValidShots({ initial, bagId: openReview.bagId }, 1));
}
