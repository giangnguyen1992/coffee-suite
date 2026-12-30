import { database } from '../database';
import { sourceSchema, type Source } from '../database/columns';
import { mayAnswer } from './eligibility';
import { endQuestion } from './followUps';
import {
	hasAnswered,
	isComplete,
	positionSchema,
	readBag,
	readReview,
	rebuyVerdictSchema,
	type Position,
	type RebuyVerdict,
	type ReviewKey
} from './review';

type Answer = { position?: Position; rebuyVerdict?: RebuyVerdict; source: Source };

export function saveReview({
	initial,
	bagId,
	now,
	...input
}: ReviewKey & Answer & { now: Date }): 'saved' | 'closed' {
	const key = { initial, bagId };
	const answer = {
		position: positionSchema.optional().parse(input.position),
		rebuyVerdict: rebuyVerdictSchema.optional().parse(input.rebuyVerdict),
		source: sourceSchema.parse(input.source)
	};
	const isConfirmation = !answer.position && !answer.rebuyVerdict;
	return database()
		.transaction(() => {
			const bag = readBag(bagId);
			const existing = readReview(key);
			if (!bag || !mayAnswer(key, bag, hasAnswered(existing))) {
				return 'closed';
			}
			if (isConfirmation && !isComplete(existing)) return 'closed';
			if (!isConfirmation) insertAnswer(key, answer, now);
			if (bag.emptyAt && isComplete(readReview(key))) endQuestion(key);
			return 'saved';
		})
		.immediate();
}

function insertAnswer(key: ReviewKey, { position, rebuyVerdict, source }: Answer, now: Date): void {
	database()
		.prepare(
			`INSERT INTO zeugnis (person_id, packung_id, schokoladig_fruchtig, mild_kraeftig, kaufurteil,
				spaeter_gesagt, wird_gefragt, quelle, kaufurteil_quelle, geaendert_am)
			SELECT id, @bagId, @fruity, @bold, @rebuyVerdict, 0, 1, @source, @rebuyVerdictSource, @at
			FROM person WHERE kuerzel = @initial
			ON CONFLICT DO UPDATE SET
				schokoladig_fruchtig = coalesce(excluded.schokoladig_fruchtig, schokoladig_fruchtig),
				mild_kraeftig = coalesce(excluded.mild_kraeftig, mild_kraeftig),
				kaufurteil = coalesce(excluded.kaufurteil, kaufurteil),
				quelle = iif(excluded.schokoladig_fruchtig IS NULL, quelle, excluded.quelle),
				kaufurteil_quelle = coalesce(excluded.kaufurteil_quelle, kaufurteil_quelle),
				geaendert_am = excluded.geaendert_am`
		)
		.run({
			...key,
			fruity: position?.fruity ?? null,
			bold: position?.bold ?? null,
			rebuyVerdict: rebuyVerdict ?? null,
			source,
			rebuyVerdictSource: rebuyVerdict ? source : null,
			at: now.toISOString()
		});
}
