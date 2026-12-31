import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, quelleSchema, zeitpunktAusText, type Quelle } from '../datenbank/spalten';
import { bleibtAussenVor } from './auffaellig';
import { besteWechseln } from './beste';
import {
	DUELLURTEILE,
	duellzustandUm,
	folgeVon,
	FOLGEN,
	istEntschieden,
	vergleichBeurteilen,
	ZAEHLT_GRUENDE,
	type Duellstand,
	type Duellurteil,
	type Duellzustand,
	type Folge,
	type Vergleichsstand
} from './duellregel';
import { OHNE_VERSUCHE } from './entdecker';
import { fristbeginn } from './fristen';
import { grundwertBeimEinmahlen, mitAbstand } from './grundwert';
import { offenePackung, packungLesen } from './packung';
import {
	besteRezeptversion,
	rezeptversionLesen,
	type Lesewahl,
	type Rezeptwahl
} from './rezeptversion';
import { gibtShot, GUELTIG, juengsteLesen, OHNE_GRENZE, shotVerlangen, UEBERHOLT } from './shot';
import { istMitgerueckt } from './shotAuswerten';
import { ueblicheLaufzeitSetzen } from './ueblicheLaufzeit';
import { juengsterVergleichbarer } from './verlauf';
import { ruhenderSieg, ruhendeVerfallenLassen } from './wechsel';
import { wirdAngeboten } from './weggefallen';
import { gespeichertesGetraenkSchema } from './werte';

export const duellurteilSchema = z.enum(DUELLURTEILE);

const gespeicherte = z.array(
	z.object({
		shotId: z.string(),
		rezeptversionId: z.number(),
		kuerzel: z.string(),
		bohneId: z.number(),
		getraenk: gespeichertesGetraenkSchema,
		gezogenAls: gespeichertesGetraenkSchema,
		zeitpunkt: zeitpunktAusText,
		vergleichsShotId: z.string(),
		zaehlt: jaNein,
		zaehltGrund: z.enum(ZAEHLT_GRUENDE),
		zaehltDoch: jaNein,
		urteil: duellurteilSchema.nullable(),
		beantwortetAm: zeitpunktAusText.nullable(),
		folge: z.enum(FOLGEN).nullable(),
		quelle: quelleSchema,
		shotGueltig: jaNein,
		ueberholt: jaNein
	})
);

export type Duell = Omit<z.infer<typeof gespeicherte>[number], 'shotGueltig' | 'ueberholt'> & {
	zustand: Duellzustand;
};

export type Wartegrund = Exclude<Vergleichsstand['grund'], 'vergleich-alt' | 'vergleich-passt'>;

export interface Urteilsergebnis {
	ergebnis: 'gespeichert' | 'unveraendert' | 'geschlossen';
	duell: Duell;
}

export function urteilen(eingabe: {
	shotId: string;
	urteil: Duellurteil;
	quelle: Quelle;
	jetzt: Date;
}): Urteilsergebnis {
	const { shotId, jetzt } = eingabe;
	const urteil = duellurteilSchema.parse(eingabe.urteil);
	const quelle = quelleSchema.parse(eingabe.quelle);
	return datenbank()
		.transaction((): Urteilsergebnis => {
			const bisheriges = duellVerlangen(shotId, jetzt);
			const { rezeptversionId, zaehlt, zustand } = bisheriges;
			if (zustand !== 'offen' && zustand !== 'aenderbar') {
				return { ergebnis: 'geschlossen', duell: bisheriges };
			}
			if (bisheriges.urteil === urteil) return { ergebnis: 'unveraendert', duell: bisheriges };

			const folge = folgeVon(zaehlt, urteil);
			const { istVersuch } = rezeptversionLesen(rezeptversionId);
			if (istEntschieden(folge) && !istEntschieden(bisheriges.folge) && !istVersuch) {
				ruhendeVerfallenLassen(rezeptversionId);
			}
			const duellId = urteilSpeichern({ shotId, urteil, folge, quelle, jetzt });
			datenbank().prepare('DELETE FROM beste_wechsel WHERE duell_id = ?').run(duellId);
			datenbank()
				.prepare("DELETE FROM uebliche_laufzeit WHERE shot_id = ? AND grund = 'entdecker'")
				.run(shotId);
			if (folge === 'neue-beste') {
				besteWechseln(rezeptversionId, 'duell', jetzt, { shotId, duellId });
				if (istVersuch) laufzeitVomSieger(shotId, jetzt);
			}
			return { ergebnis: 'gespeichert', duell: duellVerlangen(shotId, jetzt) };
		})
		.immediate();
}

export function laufzeitVomSieger(shotId: string, jetzt: Date): void {
	const { ertrag, laufzeit } = shotVerlangen(shotId);
	if (ertrag !== null && laufzeit !== null) ueblicheLaufzeitSetzen(shotId, 'entdecker', jetzt);
}

export function duell(shotId: string, jetzt: Date): Duell | null {
	return duelleLesen('duell.shot_id = ?', jetzt, shotId)[0] ?? null;
}

export function duelle({ kuerzel, bohneId, getraenk }: Lesewahl, jetzt: Date): Duell[] {
	return duelleLesen(
		'kuerzel = ? AND bohne_id = ? AND getraenk = ?',
		jetzt,
		kuerzel,
		bohneId,
		gespeichertesGetraenkSchema.parse(getraenk)
	);
}

export function duelleVonClaude(
	{ bohneId, hoechstens }: { bohneId?: number; hoechstens: number },
	jetzt: Date
): Duell[] {
	return duelleLesen(
		`duell.id IN (
			SELECT eines.id
			FROM duell AS eines
			JOIN shot AS seiner ON seiner.id = eines.shot_id
			JOIN packung ON packung.id = seiner.packung_id
			WHERE eines.quelle = 'claude' AND urteil IS NOT NULL AND seiner.kein_shot = 0
				AND packung.bohne_id = coalesce(?, packung.bohne_id)
			ORDER BY beantwortet_am DESC, eines.id DESC LIMIT ?
		)`,
		jetzt,
		bohneId ?? null,
		hoechstens
	);
}

export function gezeigterVergleich({ vergleichsShotId }: Duell): string | null {
	return gibtShot('id = ? AND kein_shot = 0', vergleichsShotId) ? vergleichsShotId : null;
}

export function offeneDuelle(jetzt: Date): (Duell & Rezeptwahl)[] {
	return offeneLesen('TRUE', jetzt).filter(wirdAngeboten).reverse();
}

function offeneLesen(bedingung: string, jetzt: Date, ...werte: number[]): Duell[] {
	const beginn = fristbeginn(jetzt).toISOString();
	return duelleLesen(
		`${bedingung} AND urteil IS NULL AND shot.zeitpunkt >= ?`,
		jetzt,
		...werte,
		beginn
	).filter(({ zustand }) => zustand === 'offen');
}

export function alsNaechstesTrinken(
	beste: { id: number; rezeptId: number; mahlgradAbstand: number },
	packungId: number,
	jetzt: Date
) {
	const { grund } = vergleichsstand(beste, packungId, jetzt);
	if (grund !== 'vergleich-passt') return { rezeptversionId: beste.id, grund };
	const rezeptversionId = nochmalTrinken(beste, jetzt);
	if (rezeptversionId === null) return null;
	const vonClaude = rezeptversionLesen(rezeptversionId).herkunft === 'tipp-claude';
	return vonClaude && rezeptversionId !== beste.id
		? null
		: { rezeptversionId, grund: 'nochmal' as const };
}

function nochmalTrinken(beste: { id: number; rezeptId: number }, jetzt: Date): number | null {
	const normale = `rezept.id = ? AND ${OHNE_VERSUCHE}`;
	if (offeneLesen(normale, jetzt, beste.rezeptId).length > 0) return null;

	const [letzter] = juengsteLesen(
		1,
		`${normale} AND shot.kein_shot = 0 AND shot.nur_verlauf = 0`,
		beste.rezeptId
	);
	if (
		letzter?.rezeptversionId === beste.id &&
		(letzter.verunglueckt || bleibtAussenVor(letzter.id))
	) {
		return beste.id;
	}

	const [juengstes] = juengsteMitMarken(1, normale, jetzt, beste.rezeptId);
	if (juengstes && juengstes.rezeptversionId !== beste.id) {
		const { shotGueltig, zustand, folge, rezeptversionId } = juengstes;
		const ohneUrteil = zustand === 'auffaellig' || zustand === 'verfallen' || folge === 'nochmal';
		if (!shotGueltig || ohneUrteil) return rezeptversionId;
	}
	return ruhenderSieg(beste);
}

export function juengstesDuell(rezeptId: number, jetzt: Date): Duell | null {
	const normale = `rezept.id = ? AND ${GUELTIG} AND ${OHNE_VERSUCHE}`;
	return juengsteMitMarken(1, normale, jetzt, rezeptId)[0] ?? null;
}

export function offenesDuell(rezeptId: number, seit: Date | null, jetzt: Date): Duell | null {
	return (
		offeneLesen('rezept.id = ?', jetzt, rezeptId).find(
			(eines) => kannEtwasAendern(eines) && !(seit !== null && seit > eines.zeitpunkt)
		) ?? null
	);
}

export function kannEtwasAendern({ zaehlt, zaehltGrund }: Duell): boolean {
	return zaehlt || zaehltGrund === 'menge-verfehlt';
}

export function kannDuellGeben(rezeptId: number, jetzt: Date): boolean {
	const beste = besteRezeptversion(rezeptId);
	const packungId = offenePackung(beste.bohneId);
	return packungId === null || vergleichsstand(beste, packungId, jetzt).duell !== null;
}

export function warumNochNichtProbieren(
	beste: { id: number; mahlgradAbstand: number },
	packungId: number,
	jetzt: Date
): Wartegrund | null {
	const { grund } = vergleichsstand(beste, packungId, jetzt);
	return grund === 'vergleich-alt' || grund === 'vergleich-passt' ? null : grund;
}

export function vergleichsstand(
	beste: { id: number; mahlgradAbstand: number },
	packungId: number,
	zeitpunkt: Date
): Vergleichsstand {
	const { eingemahlenAm } = packungLesen(packungId);
	return vergleichBeurteilen({
		packungId,
		einmahlung: eingemahlenAm && {
			am: eingemahlenAm,
			mahlgradDerBesten: mitAbstand(
				grundwertBeimEinmahlen(packungId, eingemahlenAm),
				beste.mahlgradAbstand
			)
		},
		mitgerueckt: istMitgerueckt(packungId),
		vergleichsShot: juengsterVergleichbarer(beste.id),
		zeitpunkt
	});
}

export function duellAnlegen(shotId: string, { grund, duell: neues }: Duellstand): void {
	if (!neues) return;
	datenbank()
		.prepare(
			`INSERT INTO duell (shot_id, vergleichs_shot_id, zaehlt, zaehlt_grund, zaehlt_doch, quelle)
			VALUES (?, ?, ?, ?, 0, 'app')`
		)
		.run(shotId, neues.vergleichsShotId, Number(neues.zaehlt), grund);
}

export function duellVerlangen(shotId: string, jetzt: Date): Duell {
	const gesuchtes = duell(shotId, jetzt);
	if (!gesuchtes) throw new Error(`Zum Shot ${shotId} gibt es kein Duell`);
	return gesuchtes;
}

function urteilSpeichern({
	jetzt,
	...neues
}: {
	shotId: string;
	urteil: Duellurteil;
	folge: Folge;
	quelle: Quelle;
	jetzt: Date;
}): number {
	return z.number().parse(
		datenbank()
			.prepare(
				`UPDATE duell
				SET urteil = @urteil, beantwortet_am = @am, folge = @folge, quelle = @quelle
				WHERE shot_id = @shotId RETURNING id`
			)
			.pluck()
			.get({ ...neues, am: jetzt.toISOString() })
	);
}

function duelleLesen(
	bedingung: string,
	jetzt: Date,
	...werte: (string | number | null)[]
): Duell[] {
	return juengsteMitMarken(OHNE_GRENZE, bedingung, jetzt, ...werte).map((gelesenes) => {
		const { shotGueltig: _, ...angaben } = gelesenes;
		return angaben;
	});
}

function juengsteMitMarken(
	hoechstens: number,
	bedingung: string,
	jetzt: Date,
	...werte: (string | number | null)[]
): (Duell & { shotGueltig: boolean })[] {
	const zeilen = datenbank()
		.prepare(
			`SELECT duell.shot_id AS shotId, shot.rezeptversion_id AS rezeptversionId, kuerzel,
				bohne_id AS bohneId, getraenk, coalesce(gezogen_als, getraenk) AS gezogenAls,
				shot.zeitpunkt, vergleichs_shot_id AS vergleichsShotId,
				zaehlt, zaehlt_grund AS zaehltGrund, zaehlt_doch AS zaehltDoch, urteil,
				beantwortet_am AS beantwortetAm, folge, duell.quelle, ${GUELTIG} AS shotGueltig,
				${UEBERHOLT} AS ueberholt
			FROM duell
			JOIN shot ON shot.id = duell.shot_id
			JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
			JOIN rezept ON rezept.id = rezept_id
			JOIN person ON person.id = person_id
			WHERE ${bedingung} ORDER BY shot.zeitpunkt DESC, shot.rowid DESC LIMIT ?`
		)
		.all(...werte, hoechstens);
	return gespeicherte.parse(zeilen).map(({ ueberholt, ...gelesenes }) => ({
		...gelesenes,
		zustand: duellzustandUm(jetzt, { ...gelesenes, ueberholt })
	}));
}
