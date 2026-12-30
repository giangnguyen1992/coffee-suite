import { z } from 'zod';
import { grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { database } from '../database';
import { jsonFromText } from '../database/columns';
import {
	pressureCurveFromStored,
	pressureCurveToStored,
	type PressureCurve
} from '../database/pressureCurve';
import {
	artVon,
	druckverlaufSchema,
	gespeichertesGetraenkSchema,
	istZuLang,
	startwerte,
	type Art
} from '../rezeptbuch';
import { bean } from './bean';

const KINDS = ['milch', 'espresso'] as const satisfies Art[];

const storedSuggestions = z.array(
	z.object({
		kind: z.enum(KINDS),
		dose: z.number(),
		ratio: z.number(),
		temperature: z.number(),
		pressureCurve: jsonFromText(druckverlaufSchema).transform(pressureCurveFromStored),
		reason: z.string()
	})
);

type SuggestedValues = {
	dose?: number;
	ratio?: number;
	temperature?: number;
	pressureCurve?: PressureCurve;
	reason: string;
};

export type StartingSuggestionResult =
	| { result: 'saved' }
	| { result: 'outside-limits'; violations: Grenzverstoss[] }
	| { result: 'recipe-exists'; kind: Art }
	| { result: 'unknown-bean' | 'reason-too-long' };

export function startingSuggestionsFor(beanId: number) {
	return storedSuggestions.parse(
		database()
			.prepare(
				`SELECT art AS kind, dosis AS dose, verhaeltnis AS ratio, temperatur AS temperature,
					druckverlauf AS pressureCurve, begruendung AS reason
				FROM startvorschlag WHERE bohne_id = ? ORDER BY art DESC`
			)
			.all(beanId)
	);
}

export function saveStartingSuggestion({
	beanId,
	now,
	...suggested
}: { beanId: number; now: Date } & Partial<
	Record<Art, SuggestedValues>
>): StartingSuggestionResult {
	return database()
		.transaction((): StartingSuggestionResult => {
			const roastLevel = bean(beanId)?.roastLevel;
			if (!roastLevel) return { result: 'unknown-bean' };
			const suggestions = KINDS.flatMap((kind) => {
				const given = suggested[kind];
				if (!given) return [];
				const start = startwerte(roastLevel, kind);
				return {
					kind,
					dose: given.dose ?? start.dosis,
					ratio: given.ratio ?? start.verhaeltnis,
					temperature: given.temperature ?? start.temperatur,
					pressureCurve: given.pressureCurve ?? pressureCurveFromStored(start.druckverlauf),
					reason: given.reason.trim()
				};
			});
			if (suggestions.some(({ reason }) => istZuLang(reason))) {
				return { result: 'reason-too-long' };
			}
			const violations = suggestions.flatMap(({ kind, dose, ratio, temperature, pressureCurve }) =>
				grenzenPruefen({
					dosis: dose,
					verhaeltnis: ratio,
					temperatur: temperature,
					druckverlauf: pressureCurveToStored(pressureCurve)
				}).map((violation) => ({
					...violation,
					feld: `${kind}.${violation.feld}`
				}))
			);
			if (violations.length > 0) return { result: 'outside-limits', violations };
			const taken = suggestions.find(({ kind }) => takenKinds(beanId).includes(kind));
			if (taken) return { result: 'recipe-exists', kind: taken.kind };
			for (const suggestion of suggestions) replace(beanId, suggestion, now);
			return { result: 'saved' };
		})
		.immediate();
}

function takenKinds(beanId: number): Art[] {
	const drinks = database()
		.prepare('SELECT getraenk FROM rezept WHERE bohne_id = ?')
		.pluck()
		.all(beanId);
	return z.array(gespeichertesGetraenkSchema).parse(drinks).map(artVon);
}

function replace(
	beanId: number,
	{ pressureCurve, ...suggestion }: Required<SuggestedValues> & { kind: Art },
	now: Date
): void {
	database()
		.prepare(
			`INSERT INTO startvorschlag (bohne_id, art, dosis, verhaeltnis, temperatur, druckverlauf,
				begruendung, angelegt_am)
			VALUES (@beanId, @kind, @dose, @ratio, @temperature, @pressureCurve, @reason, @at)
			ON CONFLICT DO UPDATE SET dosis = excluded.dosis, verhaeltnis = excluded.verhaeltnis,
				temperatur = excluded.temperatur, druckverlauf = excluded.druckverlauf,
				begruendung = excluded.begruendung, angelegt_am = excluded.angelegt_am`
		)
		.run({
			...suggestion,
			beanId,
			pressureCurve: JSON.stringify(pressureCurveToStored(pressureCurve)),
			at: now.toISOString()
		});
}
