import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, quelleSchema, zeitpunktAusText } from '../datenbank/spalten';

const anteil = z.number().min(0).max(1);

export const stelleSchema = z.object({ fruchtig: anteil, kraeftig: anteil });
export const kaufurteilSchema = z.enum(['immer-wieder', 'gern-mal', 'nicht-nochmal']);

export type Stelle = z.infer<typeof stelleSchema>;
export type Kaufurteil = z.infer<typeof kaufurteilSchema>;
export type Zeugniswahl = { kuerzel: string; packungId: number };
export type Zeugnis = z.infer<typeof gespeichertes>;
export type Packung = z.infer<typeof packungen>;

export const VOLLSTAENDIG = `(
	schokoladig_fruchtig IS NOT NULL AND mild_kraeftig IS NOT NULL AND kaufurteil IS NOT NULL
)`;

const STELLE_VON_CLAUDE = "(quelle = 'claude' AND schokoladig_fruchtig IS NOT NULL)";
const KAUFURTEIL_VON_CLAUDE = "(kaufurteil_quelle IS 'claude')";

const gespeichertes = z
	.object({
		fruchtig: anteil.nullable(),
		kraeftig: anteil.nullable(),
		kaufurteil: kaufurteilSchema.nullable(),
		quelle: quelleSchema,
		kaufurteilQuelle: quelleSchema.nullable(),
		spaeterGesagt: jaNein,
		wirdGefragt: jaNein
	})
	.transform(mitStelle);

const eingeordnete = z.array(
	z
		.object({
			packungId: z.number(),
			bohneId: z.number(),
			bohne: z.string(),
			fruchtig: anteil,
			kraeftig: anteil,
			kaufurteil: kaufurteilSchema
		})
		.transform(({ fruchtig, kraeftig, ...bohne }) => ({ ...bohne, stelle: { fruchtig, kraeftig } }))
);

const claudes = z.array(
	z
		.object({
			kuerzel: z.string(),
			packungId: z.number(),
			bohneId: z.number(),
			fruchtig: anteil.nullable(),
			kraeftig: anteil.nullable(),
			kaufurteil: kaufurteilSchema.nullable(),
			geaendertAm: zeitpunktAusText
		})
		.transform(mitStelle)
);

const packungen = z.object({ bohneId: z.number(), leerAm: zeitpunktAusText.nullable() });

function mitStelle<Antwort extends { fruchtig: number | null; kraeftig: number | null }>({
	fruchtig,
	kraeftig,
	...antwort
}: Antwort) {
	const stelle = fruchtig === null || kraeftig === null ? null : { fruchtig, kraeftig };
	return { stelle, ...antwort };
}

export function zeugnisseVonClaude({
	bohneId,
	hoechstens
}: {
	bohneId?: number;
	hoechstens: number;
}) {
	return claudes.parse(
		datenbank()
			.prepare(
				`SELECT kuerzel, packung_id AS packungId, bohne_id AS bohneId,
					iif(${STELLE_VON_CLAUDE}, schokoladig_fruchtig, NULL) AS fruchtig,
					iif(${STELLE_VON_CLAUDE}, mild_kraeftig, NULL) AS kraeftig,
					iif(${KAUFURTEIL_VON_CLAUDE}, kaufurteil, NULL) AS kaufurteil,
					geaendert_am AS geaendertAm
				FROM zeugnis
				JOIN person ON person.id = person_id
				JOIN packung ON packung.id = packung_id
				WHERE (${STELLE_VON_CLAUDE} OR ${KAUFURTEIL_VON_CLAUDE}) AND bohne_id = coalesce(?, bohne_id)
				ORDER BY geaendert_am DESC LIMIT ?`
			)
			.all(bohneId ?? null, hoechstens)
	);
}

export function zeugnisLesen({ kuerzel, packungId }: Zeugniswahl): Zeugnis | null {
	const zeile = datenbank()
		.prepare(
			`SELECT schokoladig_fruchtig AS fruchtig, mild_kraeftig AS kraeftig, kaufurteil, quelle,
				kaufurteil_quelle AS kaufurteilQuelle, spaeter_gesagt AS spaeterGesagt, wird_gefragt AS wirdGefragt
			FROM zeugnis JOIN person ON person.id = person_id
			WHERE kuerzel = ? AND packung_id = ?`
		)
		.get(kuerzel, packungId);
	return zeile ? gespeichertes.parse(zeile) : null;
}

export function packungLesen(packungId: number): Packung | null {
	const zeile = datenbank()
		.prepare('SELECT bohne_id AS bohneId, leer_am AS leerAm FROM packung WHERE id = ?')
		.get(packungId);
	return zeile ? packungen.parse(zeile) : null;
}

export function hatGeantwortet(zeugnis: Zeugnis | null): boolean {
	return zeugnis !== null && (zeugnis.stelle ?? zeugnis.kaufurteil) !== null;
}

export function istVollstaendig(zeugnis: Pick<Zeugnis, 'stelle' | 'kaufurteil'> | null): boolean {
	return zeugnis !== null && zeugnis.stelle !== null && zeugnis.kaufurteil !== null;
}

export function geschmackskarte({
	kuerzel,
	ohnePackungId = null
}: {
	kuerzel: string;
	ohnePackungId?: number | null;
}) {
	const vollstaendige = eingeordnete.parse(
		datenbank()
			.prepare(
				`SELECT packung.id AS packungId, bohne_id AS bohneId, bohne.name AS bohne,
					schokoladig_fruchtig AS fruchtig, mild_kraeftig AS kraeftig, kaufurteil
				FROM zeugnis
				JOIN person ON person.id = person_id
				JOIN packung ON packung.id = packung_id
				JOIN bohne ON bohne.id = bohne_id
				WHERE kuerzel = ? AND packung.id IS NOT ? AND ${VOLLSTAENDIG}
				ORDER BY geoeffnet_am DESC, packung.id DESC`
			)
			.all(kuerzel, ohnePackungId)
	);
	const juengste = new Map(vollstaendige.toReversed().map((eine) => [eine.bohneId, eine]));
	return vollstaendige.filter((eine) => juengste.get(eine.bohneId) === eine);
}
