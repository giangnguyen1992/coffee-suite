import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { command, query, requested } from '$app/server';
import { shotAendernUndNaechstesNennen } from '#lib/server/nachfrage.ts';
import * as rezeptbuch from '#lib/server/rezeptbuch/index.ts';
import * as verlaufsstand from '#lib/server/verlaufsstand.ts';

export const verlaufsliste = query(
	z.object({
		von: z.literal('claude').optional(),
		kuerzel: z.string().optional(),
		bohneId: z.int().optional(),
		hoechstens: z.int().positive()
	}),
	(auswahl) => verlaufsstand.verlaufsstand(auswahl, new Date())
);

export const shotdetails = query(
	z.string(),
	(id) => verlaufsstand.shotdetails(id, new Date()) ?? error(404)
);

export const shotAendern = command(
	rezeptbuch.korrekturSchema.extend({
		id: z.string(),
		keinShot: z.boolean().optional(),
		verunglueckt: z.boolean().optional()
	}),
	async (aenderung) => {
		await Promise.all([
			requested(verlaufsliste, 1).refreshAll(),
			requested(shotdetails, 1).refreshAll()
		]);
		return shotAendernUndNaechstesNennen({ ...aenderung, jetzt: new Date() });
	}
);
