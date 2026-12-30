import { z } from 'zod';
import { database } from '../database';
import { hasValidShots, mayAnswer } from './eligibility';
import { hasAnswered, isComplete, readBag, readReview } from './review';

const STILL_EMPTY = {
	position: null,
	rebuyVerdict: null,
	source: 'app' as const,
	rebuyVerdictSource: null,
	wasPostponed: false,
	isAsked: true
};

export function reviewsFor(bagId: number) {
	const bag = readBag(bagId);
	if (!bag) return null;
	const persons = readInitials().flatMap((initial) => {
		const key = { initial, bagId };
		const review = readReview(key);
		if (!mayAnswer(key, bag, hasAnswered(review))) return [];
		const { isAsked, ...answer } = review ?? STILL_EMPTY;
		return {
			initial,
			...answer,
			isComplete: isComplete(review),
			isAsked: isAsked && bag.emptyAt !== null && hasValidShots(key, 1)
		};
	});
	return { bagId, ...bag, persons };
}

function readInitials(): string[] {
	return z
		.array(z.string())
		.parse(database().prepare('SELECT kuerzel FROM person ORDER BY id').pluck().all());
}
