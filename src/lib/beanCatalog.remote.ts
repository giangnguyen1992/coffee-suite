import { z } from 'zod';
import { command, form, query, requested } from '$app/server';
import * as beanCatalog from '#lib/server/beanCatalog/index.ts';
import * as recipeBook from '#lib/server/rezeptbuch/index.ts';
import { kaufzeilen, kaufzeilenVon } from '#lib/server/zeugnisstand.ts';

const details = beanCatalog.detailsSchema.shape;
const input = z.string().default('');
const freeText = input.pipe(details.region.removeDefault().unwrap());

const beanForm = z.object({
	beanId: z.int().optional(),
	force: z.boolean().default(false),
	roastDate: input
		.transform((text) => text || undefined)
		.pipe(recipeBook.roestdatumSchema.optional()),
	details: beanCatalog.detailsSchema.extend({
		roaster: freeText,
		region: freeText,
		variety: freeText,
		altitude: freeText,
		processing: freeText,
		arabicaShare: input.transform(readNumber).pipe(details.arabicaShare.removeDefault()),
		tastingNotes: input.transform(readWords).pipe(details.tastingNotes.removeDefault()),
		shopLink: input.transform(addProtocol).pipe(details.shopLink.removeDefault().unwrap()),
		pastelColor: beanCatalog.pastelColorSchema.optional()
	})
});

function readNumber(text: string): number | null {
	const digits = text.trim();
	if (digits === '') return null;
	return /^\d+$/.test(digits) ? Number(digits) : NaN;
}

function readWords(text: string): string[] {
	return text
		.split(',')
		.map((word) => word.trim())
		.filter(Boolean);
}

function addProtocol(text: string): string {
	const link = text.trim();
	const hasProtocol = /^[a-z][a-z\d+-]*:/i.test(link);
	return link === '' || hasProtocol ? link : `https://${link}`;
}

const withReadTime = <Snapshot extends object>(snapshot: Snapshot) => ({
	...snapshot,
	gelesenUm: performance.timeOrigin + performance.now()
});

export const search = query(() =>
	withReadTime({ beans: beanCatalog.search(), rebuyRows: kaufzeilen() })
);

export const beansInStock = query(() => withReadTime({ beans: beanCatalog.beansInStock() }));

export const card = query(z.int(), (id) =>
	withReadTime({ ...beanCatalog.cardSnapshot(id), rebuyRows: kaufzeilenVon(id) })
);

export const album = query(() => withReadTime({ slots: beanCatalog.album() }));

export const worldMap = query(() => withReadTime(beanCatalog.worldMap()));

const sendFreshSnapshot = () =>
	Promise.all([
		requested(search, 1).refreshAll(),
		requested(beansInStock, 1).refreshAll(),
		requested(card, 1).refreshAll()
	]);

export const saveImage = form(
	z.object({ beanId: z.int(), file: z.instanceof(File) }),
	async ({ beanId, file }) => {
		const preparation = await beanCatalog.prepareImage(await file.bytes());
		if (preparation.result !== 'ready') return preparation.result;
		const { image } = preparation;
		const result = beanCatalog.saveImage({ beanId, image, now: new Date() });
		void card(beanId).refresh();
		return result;
	}
);

export const save = form(beanForm, ({ beanId: id, ...entered }) => {
	if (id !== undefined && !beanCatalog.bean(id)) return { result: 'not-found' as const };
	return beanCatalog.save({ ...entered, id, source: 'app', now: new Date() });
});

export const saveBag = command(
	z.object({ beanId: z.int(), roastDate: recipeBook.roestdatumSchema.optional() }),
	async ({ beanId, roastDate }) => {
		await sendFreshSnapshot();
		if (!beanCatalog.bean(beanId)) return 'not-found';
		recipeBook.packungSpeichern({ bohneId: beanId, roestdatum: roastDate, jetzt: new Date() });
		return 'saved';
	}
);

const bagOfBean = z.object({ beanId: z.int(), bagId: z.int() });

export const openBag = command(
	bagOfBean.extend({
		others: z.array(z.object({ bagId: z.int(), isEmpty: z.boolean() }))
	}),
	async ({ beanId, bagId, others }) => {
		await sendFreshSnapshot();
		if (!beanCatalog.bean(beanId)) return { result: 'not-found' as const };
		const result = recipeBook.packungOeffnen({
			packungId: bagId,
			andere: others.map((other) => ({ packungId: other.bagId, istLeer: other.isEmpty })),
			jetzt: new Date()
		});
		if (result !== 'andere-offen') return { result };
		const beansInStock = beanCatalog.beansInStock();
		return { result, openBeans: beansInStock.filter(({ state }) => state === 'open') };
	}
);

export const emptyBag = command(bagOfBean, async ({ beanId, bagId }) => {
	await sendFreshSnapshot();
	if (!beanCatalog.bean(beanId)) return 'not-found';
	recipeBook.packungLeer({ packungId: bagId, jetzt: new Date() });
	return 'empty';
});

export const remove = command(z.int(), (beanId) =>
	beanCatalog.bean(beanId) ? beanCatalog.remove({ beanId }) : 'not-found'
);
