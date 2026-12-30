import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { command, query } from '$app/server';
import * as tastePage from '#lib/server/geschmacksstand.ts';
import * as taste from '#lib/server/taste/index.ts';
import * as reviewPage from '#lib/server/zeugnisstand.ts';

const single = z.object({ bagId: z.int(), initial: z.string() });
const several = z.object({ bagId: z.int(), initials: z.array(z.string()).min(1) });

export const tasteSnapshot = query(
	z.string(),
	(initial) => tastePage.geschmacksstand(initial) ?? error(404)
);

export const reviewSnapshot = query(
	z.int(),
	(bagId) => reviewPage.zeugnisstand(bagId, new Date()) ?? error(404)
);

export const saveReview = command(
	single.extend({
		position: taste.positionSchema.optional(),
		rebuyVerdict: taste.rebuyVerdictSchema.optional()
	}),
	(answer) =>
		refreshed(answer.bagId, taste.saveReview({ ...answer, source: 'app', now: new Date() }))
);

export const confirm = command(several, ({ bagId, initials }) =>
	refreshed(bagId, reviewPage.alleBestaetigen({ packungId: bagId, kuerzel: initials }, new Date()))
);

export const postpone = command(
	several.extend({ doesNotRemember: z.boolean() }),
	({ bagId, initials, doesNotRemember }) => {
		const round = { packungId: bagId, kuerzel: initials, weissNichtMehr: doesNotRemember };
		return refreshed(bagId, reviewPage.alleSpaeter(round, new Date()));
	}
);

function refreshed<Result>(bagId: number, result: Result): Result {
	void reviewSnapshot(bagId).refresh();
	return result;
}
