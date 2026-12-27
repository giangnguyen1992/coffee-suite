import { z } from 'zod';
import { datenbank } from '../datenbank';
import { getraenkSchema, HEUTIGES_GETRAENK, type Getraenk } from '../rezeptbuch';
import type { OffeneBohne } from './bohnen';

export function letztesGetraenk(kuerzel: string): Getraenk | null {
	const [getraenk] = letzteLesen(HEUTIGES_GETRAENK, kuerzel);
	return getraenk === undefined ? null : getraenkSchema.parse(getraenk);
}

export function letzteBohneId(kuerzel: string, offene: OffeneBohne[]): number | null {
	const [bohneId] = letzteLesen('bohne_id', kuerzel, offene);
	return bohneId === undefined ? (offene[0]?.id ?? null) : z.number().parse(bohneId);
}

function letzteLesen(spalte: string, kuerzel: string, nurVon?: OffeneBohne[]) {
	const ids = nurVon?.map(({ id }) => id);
	return datenbank()
		.prepare(
			`SELECT ${spalte}
			FROM bestellung
			JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
			JOIN rezept ON rezept.id = rezept_id
			JOIN person ON person.id = bestellung.person_id
			WHERE kuerzel = ? AND zustand <> 'gab-keinen'
				${ids ? `AND bohne_id IN (${ids.map(() => '?').join()})` : ''}
			ORDER BY angetippt_am DESC, bestellung.id DESC LIMIT 1`
		)
		.pluck()
		.all(kuerzel, ...(ids ?? []));
}
