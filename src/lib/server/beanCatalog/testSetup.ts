import { pressureCurveFromStored } from '../database/pressureCurve';
import type { Druckverlauf, Roestgrad } from '../rezeptbuch';
import { save, saveStartingSuggestion } from './index';

const CREATED_AT = new Date('2026-12-01T00:00:00.000Z');

export function createBean(roastLevel: Roestgrad = 'mittel', now = CREATED_AT) {
	const details = { name: 'Nordlicht', roastLevel, pastelColor: 'rosa' } as const;
	const attempt = save({ details, force: true, source: 'app', now });
	if (attempt.result !== 'saved') throw new Error(`Got ${attempt.result}`);
	return { beanId: attempt.beanId, bagId: attempt.bagId ?? 0 };
}

export function rename(beanId: number, name: string): void {
	const details = { name, roastLevel: 'mittel' } as const;
	save({ id: beanId, details, force: true, source: 'app', now: CREATED_AT });
}

export function createStartingSuggestion(
	beanId: number,
	kind: 'milch' | 'espresso',
	values: { dosis: number; verhaeltnis: number; temperatur: number; druckverlauf: Druckverlauf },
	reason: string
): void {
	const { result } = saveStartingSuggestion({
		beanId,
		[kind]: {
			dose: values.dosis,
			ratio: values.verhaeltnis,
			temperature: values.temperatur,
			pressureCurve: pressureCurveFromStored(values.druckverlauf),
			reason
		},
		now: CREATED_AT
	});
	if (result !== 'saved') throw new Error(`Got ${result}`);
}
