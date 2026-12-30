import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { database, startDatabase } from '../database';
import {
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	shotAendern,
	zaehlenLassen
} from '../rezeptbuch';
import { eingemahlen, leeren, mitTipps, spaeter, verunglueckt } from '../rezeptbuch/vorbereitung';
import {
	dreamBeans,
	myTaste,
	openReviews,
	postpone,
	rebuyVerdicts,
	reviewsFor,
	saveReview,
	saveTastePortrait,
	tasteMap
} from './index';

beforeEach(() => startDatabase(':memory:'));
afterEach(() => database().close());

const HERE = { fruity: 0.2, bold: 0.7 };
const THERE = { fruity: 0.9, bold: 0.1 };

type Answer = Partial<
	Pick<Parameters<typeof saveReview>[0], 'position' | 'rebuyVerdict' | 'source'>
>;

const giveAnswer = (bagId: number, answer: Answer, initial = 'G') =>
	saveReview({ initial, bagId, source: 'app', now: spaeter(), ...answer });
const asked = (initial = 'G') =>
	openReviews({ initial }).map(({ bagId, isComplete }) => ({
		bagId,
		isComplete
	}));
const fromGiang = (bagId: number) =>
	reviewsFor(bagId)?.persons.find(({ initial }) => initial === 'G');

const waysToEmpty = {
	'via packungLeer': ({ packungId: bagId }: Setting) =>
		packungLeer({ packungId: bagId, jetzt: spaeter() }),
	'when opening the next one': ({ bohneId: beanId, packungId: bagId }: Setting) => {
		const next = packungSpeichern({ bohneId: beanId, jetzt: spaeter() });
		const others = [{ packungId: bagId, istLeer: true }];
		packungOeffnen({ packungId: next, andere: others, jetzt: spaeter() });
	}
};
type Setting = Pick<ReturnType<typeof mitTipps>, 'bohneId' | 'packungId'>;

test.each(Object.entries(waysToEmpty))(
	'whoever had a valid shot with the empty bag is asked, %s',
	(_, empty) => {
		const setting = mitTipps();
		const { packungId: bagId, erster: first } = setting;
		const both = { G: [{ bagId, isComplete: false }], H: [] };
		const all = () => ({ G: asked('G'), H: asked('H') });

		expect(all()).toEqual({ G: [], H: [] });
		setting.regeln(0, -1);
		const hotter = setting.probieren();
		if (hotter.ergebnis !== 'angenommen') throw new Error('The tip was outdated');
		const outlier = setting.trinken(hotter.rezeptversionId, { laufzeit: 15 });
		empty(setting);
		expect(all()).toEqual(both);

		verunglueckt(first);
		expect(all()).toEqual({ G: [], H: [] });
		expect(giveAnswer(bagId, { position: HERE })).toBe('closed');
		expect(zaehlenLassen({ shotId: outlier, jetzt: spaeter() }).ergebnis).toBe('gespeichert');
		expect(all()).toEqual(both);
		shotAendern({ id: outlier, keinShot: true, jetzt: spaeter() });
		expect(all()).toEqual({ G: [], H: [] });
	}
);

test('“Später” keeps the question once, only “Weiß nicht mehr” or a complete review ends it', () => {
	const { packungId: bagId, helena } = eingemahlen();
	helena.trinken();
	const say = (initial: string, doesNotRemember: boolean) =>
		postpone({ initial, bagId, doesNotRemember, now: spaeter() });
	expect(say('G', false)).toBe('closed');
	packungLeer({ packungId: bagId, jetzt: spaeter() });
	const open = [{ bagId, isComplete: false }];

	expect(say('G', true)).toBe('asks-again');
	expect(say('G', false)).toBe('asks-again');
	expect(say('G', false)).toBe('asks-again');
	expect(asked('G')).toEqual(open);
	giveAnswer(bagId, { position: HERE });
	expect(say('G', true)).toBe('ended');
	expect(asked('G')).toEqual([]);
	expect(say('G', false)).toBe('closed');
	expect(fromGiang(bagId)).toMatchObject({ position: HERE, rebuyVerdict: null });

	expect(asked('H')).toEqual(open);
	giveAnswer(bagId, { position: HERE }, 'H');
	expect(asked('H')).toEqual(open);
	giveAnswer(bagId, { rebuyVerdict: 'gern-mal' }, 'H');
	expect(asked('H')).toEqual([]);
});

test('before the bag is empty the review needs five valid shots, afterwards it is confirmed once', () => {
	const { packungId: bagId, giang } = eingemahlen();
	const others = [giang.trinken(), giang.trinken(), giang.trinken()];
	verunglueckt(giang.trinken());
	expect(giveAnswer(bagId, { position: HERE })).toBe('closed');
	expect(reviewsFor(bagId)?.persons).toEqual([]);
	giang.trinken();
	expect(giveAnswer(bagId, { position: HERE })).toBe('saved');
	expect(giveAnswer(bagId, {})).toBe('closed');
	expect(giveAnswer(bagId, { rebuyVerdict: 'immer-wieder' })).toBe('saved');
	others.forEach(verunglueckt);
	expect(giveAnswer(bagId, { position: THERE })).toBe('saved');
	expect(asked()).toEqual([]);

	packungLeer({ packungId: bagId, jetzt: spaeter() });
	expect(asked()).toEqual([{ bagId, isComplete: true }]);
	expect(giveAnswer(bagId, {})).toBe('saved');
	expect(asked()).toEqual([]);
	expect(fromGiang(bagId)).toMatchObject({ position: THERE, rebuyVerdict: 'immer-wieder' });
});

test('there is one review per person and bag, and the latest bag with a complete one counts on the map', () => {
	const { bohneId: beanId, packungId: bagId, giang, helena } = eingemahlen();
	helena.trinken();
	const next = packungSpeichern({ bohneId: beanId, jetzt: spaeter() });
	packungLeer({ packungId: bagId, jetzt: spaeter() });
	giveAnswer(bagId, { rebuyVerdict: 'gern-mal' });
	giveAnswer(bagId, { position: HERE });
	giveAnswer(bagId, { position: THERE });
	giveAnswer(bagId, { position: HERE, rebuyVerdict: 'nicht-nochmal' }, 'H');
	expect(reviewsFor(bagId)?.persons).toMatchObject([
		{ initial: 'G', position: THERE, rebuyVerdict: 'gern-mal' },
		{ initial: 'H', position: HERE, rebuyVerdict: 'nicht-nochmal' }
	]);

	packungOeffnen({ packungId: next, jetzt: spaeter() });
	giang.trinken();
	packungLeer({ packungId: next, jetzt: spaeter() });
	const map = (withoutBagId?: number) => tasteMap({ initial: 'G', withoutBagId });
	giveAnswer(next, { position: HERE });
	expect(map()).toMatchObject([{ bagId, position: THERE, rebuyVerdict: 'gern-mal' }]);
	giveAnswer(next, { rebuyVerdict: 'immer-wieder' });
	giveAnswer(bagId, { position: THERE });
	const latest = { bagId: next, beanId, position: HERE, rebuyVerdict: 'immer-wieder' };
	expect(map()).toEqual([expect.objectContaining(latest)]);
	expect(map(next)).toMatchObject([{ bagId, position: THERE }]);
});

test('the source changes only with the position', () => {
	const { packungId: bagId } = eingemahlen();
	packungLeer({ packungId: bagId, jetzt: spaeter() });
	const sourceAfter = (answer: Answer) => {
		expect(giveAnswer(bagId, answer)).toBe('saved');
		return fromGiang(bagId)?.source;
	};
	expect(sourceAfter({ position: HERE, source: 'claude' })).toBe('claude');
	expect(sourceAfter({ rebuyVerdict: 'gern-mal' })).toBe('claude');
	expect(sourceAfter({})).toBe('claude');
	expect(sourceAfter({ position: HERE })).toBe('app');
	expect(sourceAfter({ rebuyVerdict: 'immer-wieder', source: 'claude' })).toBe('app');
	expect(sourceAfter({ position: THERE, source: 'claude' })).toBe('claude');
});

test('a dream bean got “Immer wieder” for the two latest bags that a person judged', () => {
	const { bohneId: beanId, packungId: first, giang, helena } = eingemahlen();
	helena.trinken();
	const [third, second, fourth] = [1, 2, 3].map(() =>
		packungSpeichern({ bohneId: beanId, jetzt: spaeter() })
	) as [number, number, number];
	const finish = (bagId: number) => {
		packungOeffnen({ packungId: bagId, jetzt: spaeter() });
		giang.trinken();
		helena.trinken();
		packungLeer({ packungId: bagId, jetzt: spaeter() });
	};
	const all = () => ({ G: dreamBeans({ initial: 'G' }), H: dreamBeans({ initial: 'H' }) });

	packungLeer({ packungId: first, jetzt: spaeter() });
	giveAnswer(first, { rebuyVerdict: 'immer-wieder' });
	finish(second);
	giveAnswer(second, { rebuyVerdict: 'immer-wieder' }, 'H');
	expect(all()).toEqual({ G: [], H: [] });
	giveAnswer(second, { rebuyVerdict: 'immer-wieder' });
	expect(all()).toEqual({ G: [beanId], H: [] });

	finish(third);
	giveAnswer(third, { position: HERE });
	expect(all()).toEqual({ G: [beanId], H: [] });
	giveAnswer(third, { rebuyVerdict: 'gern-mal' });
	expect(all()).toEqual({ G: [], H: [] });
	finish(fourth);
	giveAnswer(fourth, { rebuyVerdict: 'immer-wieder' });
	expect(all()).toEqual({ G: [], H: [] });
	giveAnswer(third, { rebuyVerdict: 'immer-wieder' });
	expect(all()).toEqual({ G: [beanId], H: [] });
});

test('a rebuy verdict leads to the latest bag that the person may answer about', () => {
	const { bohneId: beanId, packungId: first, giang } = eingemahlen();
	const [second, third] = [1, 2].map(() =>
		packungSpeichern({ bohneId: beanId, jetzt: spaeter() })
	) as [number, number];
	const open = (bagId: number) => packungOeffnen({ packungId: bagId, jetzt: spaeter() });
	const drink = (count: number) => Array.from({ length: count }, () => giang.trinken());
	const onlyGiang = (row: object) => [
		{
			beanId,
			persons: [
				{ initial: 'G', rebuyVerdict: null, previousVerdict: null, isDreamBean: false, ...row }
			]
		}
	];
	const doesNotRemember = () =>
		postpone({ initial: 'G', bagId: first, doesNotRemember: true, now: spaeter() });

	expect(rebuyVerdicts()).toEqual([]);
	packungLeer({ packungId: first, jetzt: spaeter() });
	expect(rebuyVerdicts()).toEqual(onlyGiang({ bagId: first }));
	expect([doesNotRemember(), doesNotRemember()]).toEqual(['asks-again', 'ended']);
	open(second);
	drink(4);
	expect(rebuyVerdicts()).toEqual(onlyGiang({ bagId: first }));
	giveAnswer(first, { rebuyVerdict: 'immer-wieder' });
	expect(rebuyVerdicts()).toEqual(onlyGiang({ bagId: first, rebuyVerdict: 'immer-wieder' }));

	drink(1);
	expect(rebuyVerdicts()).toEqual(onlyGiang({ bagId: second, previousVerdict: 'immer-wieder' }));
	giveAnswer(second, { rebuyVerdict: 'immer-wieder' });
	const dream = { rebuyVerdict: 'immer-wieder', isDreamBean: true };
	expect(rebuyVerdicts()).toEqual(onlyGiang({ bagId: second, ...dream }));
	packungLeer({ packungId: second, jetzt: spaeter() });
	open(third);
	expect(rebuyVerdicts(beanId)).toEqual(onlyGiang({ bagId: second, ...dream }));
	expect(rebuyVerdicts(beanId + 1)).toEqual([]);
});

function reviewed(answer: Answer, initial = 'G') {
	const { bohneId: beanId, packungId: bagId, giang, helena } = eingemahlen();
	helena.trinken();
	leeren(bagId);
	giveAnswer(bagId, answer, initial);
	return { beanId, bagId, giang };
}

test('there is a favorite corner where of three beans with “Immer wieder” every two lie close together', () => {
	const corners = (initial = 'G') => myTaste({ initial }).favoriteCorners;
	const place = (fruity: number, bold: number, initial?: string) =>
		reviewed({ position: { fruity, bold }, rebuyVerdict: 'immer-wieder' }, initial);
	const ids = (...beans: { beanId: number }[]) => beans.map(({ beanId }) => beanId);

	const [left, middle, far] = [place(0.1, 0.9), place(0.3, 0.9), place(0.5, 0.9)];
	expect(corners()).toEqual([]);
	const justNear = place(0.34, 0.9);
	expect(corners()).toEqual([ids(left, middle, far, justNear)]);
	giveAnswer(far.bagId, { position: { fruity: 0.59, bold: 0.9 } });
	expect(corners()).toEqual([ids(left, middle, justNear)]);

	const [bottom, beside] = [place(0.8, 0.1), place(0.9, 0.1)];
	place(0.85, 0.12, 'H');
	reviewed({ position: { fruity: 0.85, bold: 0.12 }, rebuyVerdict: 'gern-mal' });
	reviewed({ rebuyVerdict: 'immer-wieder' });
	const tooHigh = place(0.85, 0.5);
	expect(corners()).toEqual([ids(left, middle, justNear)]);
	expect(corners('H')).toEqual([]);
	giveAnswer(tooHigh.bagId, { position: { fruity: 0.85, bold: 0.4 } });
	const second = ids(bottom, beside, tooHigh);
	expect(corners()).toEqual([ids(left, middle, justNear), second]);
	const fourth = place(0.8, 0.2);
	expect(corners()).toEqual([[...second, fourth.beanId], ids(left, middle, justNear)]);

	const { beanId, giang } = middle;
	const next = packungSpeichern({ bohneId: beanId, jetzt: spaeter() });
	packungOeffnen({ packungId: next, jetzt: spaeter() });
	giang.trinken();
	leeren(next);
	giveAnswer(next, { rebuyVerdict: 'nicht-nochmal' });
	expect(corners()).toHaveLength(2);
	giveAnswer(next, { position: { fruity: 0.3, bold: 0.9 } });
	expect(corners()).toEqual([[...second, fourth.beanId]]);
	giveAnswer(next, { rebuyVerdict: 'immer-wieder' });
	expect(corners()).toHaveLength(2);
	giveAnswer(next, { rebuyVerdict: 'gern-mal' });
	expect(corners()).toHaveLength(1);
});

test('there is one taste portrait per person, it names the beans at writing and the reviews after it', () => {
	const complete = { position: HERE, rebuyVerdict: 'gern-mal' } as const;
	const text = { headline: 'Nuss und Wumms.', sentences: ['Du magst es kräftig.', 'Oft pur.'] };
	const write = (initial: string, changes: Partial<typeof text> = {}) =>
		saveTastePortrait({ initial, ...text, ...changes, now: spaeter() });
	const tastePortrait = (initial = 'G') => myTaste({ initial }).tastePortrait;
	const { bagId: partial } = reviewed({ rebuyVerdict: 'gern-mal' });

	expect(write('G')).toBe('no-beans');
	expect(write('X')).toBe('no-beans');
	expect(tastePortrait()).toBeNull();
	const { bagId } = reviewed(complete);
	giveAnswer(bagId, complete, 'H');
	expect([write('G'), write('H')]).toEqual(['saved', 'saved']);
	const first = tastePortrait();
	expect(first).toMatchObject({ ...text, beanCount: 1, newerReviews: 0 });

	const { packungId: later } = eingemahlen();
	leeren(later);
	postpone({ initial: 'G', bagId: later, doesNotRemember: false, now: spaeter() });
	expect(tastePortrait()).toEqual(first);
	giveAnswer(partial, { position: THERE });
	giveAnswer(later, { position: THERE });
	giveAnswer(bagId, {});
	expect(tastePortrait()).toEqual({ ...first, newerReviews: 2 });

	const ten = Array.from({ length: 10 }, (_, i) => `Satz ${i}.`);
	const invalid = [
		{ sentences: [...ten, 'Einer zu viel.'] },
		{ sentences: [] },
		{ sentences: ['Gut.', '  '] },
		{ sentences: ['Zwei\nZeilen.'] },
		{ sentences: ['x'.repeat(301)] },
		{ headline: ' ' },
		{ headline: 'x'.repeat(81) }
	];
	for (const input of invalid) expect(() => write('G', input)).toThrow();
	expect(tastePortrait()).toEqual({ ...first, newerReviews: 2 });

	const helenasPortrait = tastePortrait('H');
	expect(write('G', { headline: ' Neu. ', sentences: ten })).toBe('saved');
	const newer = { headline: 'Neu.', sentences: ten, beanCount: 2, newerReviews: 0 };
	expect(tastePortrait()).toMatchObject(newer);
	expect(tastePortrait('H')).toEqual(helenasPortrait);
});
