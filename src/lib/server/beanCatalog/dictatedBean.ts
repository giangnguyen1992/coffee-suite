import { z } from 'zod';
import { database } from '../database';
import {
	packungenVon,
	packungSpeichern,
	roestdatumBerichtigen,
	roestgradSchema
} from '../rezeptbuch';
import { bean } from './bean';
import type { Details } from './details';
import { isSameBean, save } from './save';
import type { FoundBean } from './search';

const REPEAT_WINDOW = 2 * 60 * 1000;

const recentBeans = z.array(
	z.object({
		id: z.number(),
		name: z.string(),
		roastLevel: roestgradSchema,
		roaster: z.string().nullable()
	})
);

type NamedDetails = Partial<Omit<Details, 'pastelColor'>>;

export type DictatedBean = {
	beanId?: number;
	details?: NamedDetails;
	newBag?: boolean;
	bagId?: number;
	roastDate?: string | null;
	force?: boolean;
	now: Date;
};

export type DictatedBeanResult =
	| { result: 'saved'; beanId: number; bagId: number | null }
	| { result: 'already-exists'; beans: FoundBean[]; isCorrection: boolean }
	| { result: 'just-saved'; beanId: number; bagId: number | null }
	| {
			result:
				| 'unknown-bean'
				| 'foreign-bag'
				| 'bag-without-bean'
				| 'new-and-old-bag'
				| 'roast-date-without-bag'
				| 'bag-without-roast-date'
				| 'nothing-to-change'
				| 'name-missing'
				| 'roast-level-missing';
	  };

export function saveDictatedBean(dictation: DictatedBean): DictatedBeanResult {
	return database()
		.transaction(() => {
			const { beanId } = dictation;
			return beanId === undefined ? create(dictation) : amend({ ...dictation, beanId });
		})
		.immediate();
}

function create({
	details: { name, roastLevel, ...rest } = {},
	bagId,
	roastDate,
	force,
	now
}: DictatedBean): DictatedBeanResult {
	if (bagId !== undefined) return { result: 'bag-without-bean' };
	if (name === undefined) return { result: 'name-missing' };
	if (roastLevel === undefined) return { result: 'roast-level-missing' };
	const details = { ...rest, name, roastLevel };
	const named = { name, roastLevel, roaster: details.roaster ?? null };
	const repeated = justCreatedBeans(now).find((created) => isSameBean(created, named));
	if (repeated) {
		return { result: 'just-saved', beanId: repeated.id, bagId: null };
	}
	const created = save({
		details,
		roastDate: roastDate ?? undefined,
		force,
		source: 'claude',
		now
	});
	if (created.result !== 'saved') return { ...created, isCorrection: false };
	return { ...created, bagId: created.bagId ?? null };
}

function amend({
	beanId,
	details = {},
	newBag = false,
	bagId,
	roastDate,
	force,
	now
}: DictatedBean & { beanId: number }): DictatedBeanResult {
	const previous = bean(beanId);
	if (!previous) return { result: 'unknown-bean' };
	if (newBag && bagId !== undefined) return { result: 'new-and-old-bag' };
	if (bagId !== undefined && roastDate === undefined) {
		return { result: 'bag-without-roast-date' };
	}
	if (roastDate !== undefined && !newBag && bagId === undefined) {
		return { result: 'roast-date-without-bag' };
	}
	if (bagId !== undefined && !packungenVon(beanId).some(({ id }) => id === bagId)) {
		return { result: 'foreign-bag' };
	}
	const named = Object.entries(details).filter(([, value]) => value !== undefined);
	if (named.length === 0 && !newBag && bagId === undefined) {
		return { result: 'nothing-to-change' };
	}
	if (newBag) {
		const repeated = justCreatedBag(beanId, roastDate ?? null, now);
		if (repeated !== undefined) {
			return { result: 'just-saved', beanId, bagId: repeated };
		}
	}
	if (named.length > 0) {
		const corrected = { ...previous, ...Object.fromEntries(named) };
		const { source } = previous;
		const attempt = save({ id: beanId, details: corrected, force, source, now });
		if (attempt.result !== 'saved') return { ...attempt, isCorrection: true };
	}
	if (newBag) {
		const created = packungSpeichern({
			bohneId: beanId,
			roestdatum: roastDate ?? undefined,
			jetzt: now
		});
		return { result: 'saved', beanId, bagId: created };
	}
	if (bagId === undefined || roastDate === undefined) {
		return { result: 'saved', beanId, bagId: null };
	}
	roestdatumBerichtigen({ packungId: bagId, roestdatum: roastDate });
	return { result: 'saved', beanId, bagId };
}

function repeatedSince(now: Date): string {
	return new Date(now.getTime() - REPEAT_WINDOW).toISOString();
}

function justCreatedBeans(now: Date) {
	return recentBeans.parse(
		database()
			.prepare(`SELECT id, name, roestgrad AS roastLevel, roesterei AS roaster FROM bohne
				WHERE angelegt_am >= ?`)
			.all(repeatedSince(now))
	);
}

function justCreatedBag(beanId: number, roastDate: string | null, now: Date): number | undefined {
	return z
		.number()
		.optional()
		.parse(
			database()
				.prepare(
					'SELECT id FROM packung WHERE bohne_id = ? AND roestdatum IS ? AND angelegt_am >= ?'
				)
				.pluck()
				.get(beanId, roastDate, repeatedSince(now))
		);
}
