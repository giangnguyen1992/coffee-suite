import { z } from 'zod';
import { heutigesGetraenk } from '#lib/getraenke.ts';
import { datenbank } from '../datenbank';
import { packungenVon, rezeptversionen, type Getraenk } from '../rezeptbuch';
import { gueltigeShots } from './berechtigung';
import { JUENGSTE_ZUERST } from './kaufurteile';
import { geschmackskarte, kaufurteilSchema, stelleSchema } from './zeugnis';

const gesagte = z.array(
	z.object({
		bohneId: z.number(),
		fruchtig: stelleSchema.shape.fruchtig.nullable(),
		kraeftig: stelleSchema.shape.kraeftig.nullable(),
		kaufurteil: kaufurteilSchema.nullable()
	})
);

export type Zeugniszeile = ReturnType<typeof zeugniszeilen>[number];

export function zeugniszeilen({ kuerzel }: { kuerzel: string }) {
	const zeilen = gesagte.parse(
		datenbank()
			.prepare(
				`SELECT bohne_id AS bohneId, schokoladig_fruchtig AS fruchtig, mild_kraeftig AS kraeftig,
					kaufurteil
				FROM zeugnis
				JOIN person ON person.id = person_id
				JOIN packung ON packung.id = packung_id
				WHERE kuerzel = ? AND coalesce(schokoladig_fruchtig, kaufurteil) IS NOT NULL
				ORDER BY ${JUENGSTE_ZUERST}`
			)
			.all(kuerzel)
	);
	const aufDerKarte = new Map(
		geschmackskarte({ kuerzel }).map(({ bohneId, stelle }) => [bohneId, stelle])
	);
	const jeBohne = Map.groupBy(zeilen, ({ bohneId }) => bohneId);
	return [...jeBohne].map(([bohneId, juengsteZuerst]) => {
		const [gesagteStelle] = juengsteZuerst.flatMap(({ fruchtig, kraeftig }) =>
			fruchtig === null || kraeftig === null ? [] : { fruchtig, kraeftig }
		);
		return {
			bohneId,
			stelle: aufDerKarte.get(bohneId) ?? gesagteStelle ?? null,
			kaufurteil: juengsteZuerst.find(({ kaufurteil }) => kaufurteil)?.kaufurteil ?? null
		};
	});
}

export function getrunkenes({ kuerzel, bohneId }: { kuerzel: string; bohneId: number }) {
	const juengsteZuerst = packungenVon(bohneId)
		.flatMap(({ id: packungId }) => gueltigeShots({ kuerzel, packungId }))
		.sort((a, b) => b.zeitpunkt.getTime() - a.zeitpunkt.getTime());
	const getraenk =
		meistgetrunkenes(juengsteZuerst.map((shot) => heutigesGetraenk(shot.getraenk))) ?? null;
	const beste =
		getraenk && rezeptversionen({ kuerzel, bohneId, getraenk }).find(({ istBeste }) => istBeste);
	return { shots: juengsteZuerst.length, getraenk, beste: beste ?? null };
}

export function meistgetrunkenes(juengsteZuerst: Getraenk[]): Getraenk | undefined {
	const anzahl = (getraenk: Getraenk) =>
		juengsteZuerst.filter((eines) => eines === getraenk).length;
	return juengsteZuerst.toSorted((a, b) => anzahl(b) - anzahl(a))[0];
}
