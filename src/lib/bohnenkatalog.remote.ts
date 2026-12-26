import { z } from 'zod';
import { command, form, query, requested } from '$app/server';
import * as bohnenkatalog from '#lib/server/bohnenkatalog/index.ts';
import * as rezeptbuch from '#lib/server/rezeptbuch/index.ts';
import { kaufzeilen, kaufzeilenVon } from '#lib/server/zeugnisstand.ts';

const angaben = bohnenkatalog.angabenSchema.shape;
const eingabe = z.string().default('');
const freitext = eingabe.pipe(angaben.region.removeDefault().unwrap());

const formular = z.object({
	bohneId: z.int().optional(),
	trotzdem: z.boolean().default(false),
	roestdatum: eingabe
		.transform((text) => text || undefined)
		.pipe(rezeptbuch.roestdatumSchema.optional()),
	angaben: bohnenkatalog.angabenSchema.extend({
		roesterei: freitext,
		region: freitext,
		varietaet: freitext,
		anbauhoehe: freitext,
		aufbereitung: freitext,
		arabicaAnteil: eingabe.transform(zahlLesen).pipe(angaben.arabicaAnteil.removeDefault()),
		geschmackswoerter: eingabe
			.transform(woerterLesen)
			.pipe(angaben.geschmackswoerter.removeDefault()),
		shoplink: eingabe.transform(schemaErgaenzen).pipe(angaben.shoplink.removeDefault().unwrap()),
		pastellfarbe: bohnenkatalog.pastellfarbeSchema.optional()
	})
});

function zahlLesen(text: string): number | null {
	const ziffern = text.trim();
	if (ziffern === '') return null;
	return /^\d+$/.test(ziffern) ? Number(ziffern) : NaN;
}

function woerterLesen(text: string): string[] {
	return text
		.split(',')
		.map((wort) => wort.trim())
		.filter(Boolean);
}

function schemaErgaenzen(text: string): string {
	const link = text.trim();
	const hatSchema = /^[a-z][a-z\d+-]*:/i.test(link);
	return link === '' || hatSchema ? link : `https://${link}`;
}

const mitLesezeit = <Stand extends object>(stand: Stand) => ({
	...stand,
	gelesenUm: performance.timeOrigin + performance.now()
});

export const suchen = query(() =>
	mitLesezeit({ bohnen: bohnenkatalog.suchen(), kaufzeilen: kaufzeilen() })
);

export const vorraetige = query(() => mitLesezeit({ bohnen: bohnenkatalog.vorraetige() }));

export const karte = query(z.int(), (id) =>
	mitLesezeit({ ...bohnenkatalog.kartenstand(id), kaufzeilen: kaufzeilenVon(id) })
);

export const album = query(() => mitLesezeit({ plaetze: bohnenkatalog.album() }));

export const weltkarte = query(() => mitLesezeit(bohnenkatalog.weltkarte()));

const frischenStandMitschicken = () =>
	Promise.all([
		requested(suchen, 1).refreshAll(),
		requested(vorraetige, 1).refreshAll(),
		requested(karte, 1).refreshAll()
	]);

export const bildSpeichern = form(
	z.object({ bohneId: z.int(), datei: z.instanceof(File) }),
	async ({ bohneId, datei }) => {
		const vorbereitung = await bohnenkatalog.bildVorbereiten(await datei.bytes());
		if (vorbereitung.ergebnis !== 'bereit') return vorbereitung.ergebnis;
		const { bild } = vorbereitung;
		const ergebnis = bohnenkatalog.bildSpeichern({ bohneId, bild, jetzt: new Date() });
		void karte(bohneId).refresh();
		return ergebnis;
	}
);

export const speichern = form(formular, ({ bohneId: id, ...eingegeben }) => {
	if (id !== undefined && !bohnenkatalog.bohne(id)) return { ergebnis: 'gibt-es-nicht' as const };
	return bohnenkatalog.speichern({ ...eingegeben, id, quelle: 'app', jetzt: new Date() });
});

export const packungSpeichern = command(
	z.object({ bohneId: z.int(), roestdatum: rezeptbuch.roestdatumSchema.optional() }),
	async (packung) => {
		await frischenStandMitschicken();
		if (!bohnenkatalog.bohne(packung.bohneId)) return 'gibt-es-nicht';
		rezeptbuch.packungSpeichern({ ...packung, jetzt: new Date() });
		return 'gespeichert';
	}
);

const packungEinerBohne = z.object({ bohneId: z.int(), packungId: z.int() });

export const packungOeffnen = command(
	packungEinerBohne.extend({
		andere: z.array(z.object({ packungId: z.int(), istLeer: z.boolean() }))
	}),
	async ({ bohneId, ...packung }) => {
		await frischenStandMitschicken();
		if (!bohnenkatalog.bohne(bohneId)) return { ergebnis: 'gibt-es-nicht' as const };
		const ergebnis = rezeptbuch.packungOeffnen({ ...packung, jetzt: new Date() });
		if (ergebnis !== 'andere-offen') return { ergebnis };
		const vorraetige = bohnenkatalog.vorraetige();
		return { ergebnis, offene: vorraetige.filter(({ zustand }) => zustand === 'offen') };
	}
);

export const packungLeer = command(packungEinerBohne, async ({ bohneId, packungId }) => {
	await frischenStandMitschicken();
	if (!bohnenkatalog.bohne(bohneId)) return 'gibt-es-nicht';
	rezeptbuch.packungLeer({ packungId, jetzt: new Date() });
	return 'leer';
});

export const loeschen = command(z.int(), (bohneId) =>
	bohnenkatalog.bohne(bohneId) ? bohnenkatalog.loeschen({ bohneId }) : 'gibt-es-nicht'
);
