import { z } from 'zod';
import { istErlaubterWert } from '#lib/shotwerte.ts';
import { datenbank } from '../datenbank';
import type { Bestellung } from './bestellung';
import { freiIn } from './fristen';

export function mahlgradWaehrend({ id, angetipptAm }: Bestellung, jetzt: Date): number | null {
	const ende = new Date(jetzt.getTime() + Math.min(0, freiIn(angetipptAm, jetzt)));
	const zeile = datenbank()
		.prepare(
			`SELECT auf + mahlgrad_abstand
			FROM bestellung
			JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
			JOIN mahlgrad_aenderung ON mahlgrad_aenderung.packung_id = bestellung.packung_id
			WHERE bestellung.id = @id AND geaendert_am <= min(@ende, coalesce((
				SELECT min(naechste.angetippt_am) FROM bestellung AS naechste
				WHERE (naechste.angetippt_am, naechste.id) > (bestellung.angetippt_am, bestellung.id)
			), @ende))
			ORDER BY geaendert_am DESC, mahlgrad_aenderung.id DESC LIMIT 1`
		)
		.pluck()
		.get({ id, ende: ende.toISOString() });
	const mahlgrad = z.number().optional().parse(zeile);
	return mahlgrad !== undefined && istErlaubterWert('mahlgrad', mahlgrad) ? mahlgrad : null;
}
