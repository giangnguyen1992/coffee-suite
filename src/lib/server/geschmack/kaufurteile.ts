import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, zeitpunktAusText } from '../datenbank/spalten';
import { darfAntworten } from './berechtigung';
import { kaufurteilSchema } from './zeugnis';

export const JUENGSTE_ZUERST = 'geoeffnet_am DESC, packung.id DESC';

const beurteilbare = z.array(
	z.object({
		bohneId: z.number(),
		kuerzel: z.string(),
		packungId: z.number(),
		leerAm: zeitpunktAusText.nullable(),
		hatGeantwortet: jaNein,
		kaufurteil: kaufurteilSchema.nullable()
	})
);

type Beurteilbare = z.infer<typeof beurteilbare>[number];

export function traumbohnen({ kuerzel }: { kuerzel: string }): number[] {
	return z.array(z.number()).parse(
		datenbank()
			.prepare(
				`SELECT bohne_id FROM (
					SELECT bohne_id, kaufurteil, row_number() OVER (
						PARTITION BY bohne_id ORDER BY ${JUENGSTE_ZUERST}
					) AS wievielte
					FROM zeugnis
					JOIN person ON person.id = person_id
					JOIN packung ON packung.id = packung_id
					WHERE kuerzel = ? AND kaufurteil IS NOT NULL
				)
				WHERE wievielte <= 2
				GROUP BY bohne_id HAVING sum(kaufurteil = 'immer-wieder') = 2`
			)
			.pluck()
			.all(kuerzel)
	);
}

export function kaufurteile(bohneId: number | null = null) {
	const zeilen = beurteilbare.parse(
		datenbank()
			.prepare(
				`SELECT bohne_id AS bohneId, kuerzel, packung.id AS packungId, leer_am AS leerAm,
					coalesce(schokoladig_fruchtig, kaufurteil) IS NOT NULL AS hatGeantwortet,
					kaufurteil
				FROM packung
				CROSS JOIN person
				LEFT JOIN zeugnis ON packung_id = packung.id AND person_id = person.id
				WHERE geoeffnet_am IS NOT NULL AND bohne_id = coalesce(?, bohne_id)
				ORDER BY person.id, ${JUENGSTE_ZUERST}`
			)
			.all(bohneId)
	);
	const jeBohne = Map.groupBy(zeilen, (zeile) => zeile.bohneId);
	const personen = new Set(zeilen.map(({ kuerzel }) => kuerzel));
	const traumbohnenVon = new Map(
		[...personen].map((eine) => [eine, traumbohnen({ kuerzel: eine })])
	);
	return [...jeBohne].flatMap(([bohneId, packungen]) => {
		const jePerson = Map.groupBy(packungen, ({ kuerzel }) => kuerzel);
		const beurteilende = [...jePerson].flatMap(([kuerzel, ihre]) => {
			const beurteilung = juengsteBeurteilen(ihre);
			const istTraumbohne = traumbohnenVon.get(kuerzel)?.includes(bohneId) ?? false;
			return beurteilung ? { kuerzel, ...beurteilung, istTraumbohne } : [];
		});
		return beurteilende.length > 0 ? { bohneId, personen: beurteilende } : [];
	});
}

function juengsteBeurteilen(juengsteZuerst: Beurteilbare[]) {
	const gezeigte = juengsteZuerst.find((packung) =>
		darfAntworten(packung, packung, packung.hatGeantwortet)
	);
	if (!gezeigte) return null;
	const { packungId, kaufurteil } = gezeigte;
	const frueheres = juengsteZuerst.find((packung) => packung.kaufurteil)?.kaufurteil ?? null;
	return { packungId, kaufurteil, zuletzt: kaufurteil ? null : frueheres };
}
