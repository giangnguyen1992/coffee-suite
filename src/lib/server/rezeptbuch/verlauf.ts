import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jsonAusText, zeitpunktAusText, type Quelle } from '../datenbank/spalten';
import { auffaelligLesen, bleibtAussenVor } from './auffaellig';
import {
	eintraegeLesen,
	GUELTIG,
	juengsteLesen,
	kurveSchema,
	OHNE_GRENZE,
	SHOTS_MIT_REZEPT,
	shotVerlangen,
	type GespeicherterShot
} from './shot';
import { type Getraenk } from './werte';
import { HEUTIGES_GETRAENK } from './weggefallen';
import type { Auffaellig } from './zeitregel';

export type Eintrag = GespeicherterShot & { auffaellig: Auffaellig | null };
export type Verlaufsfilter = {
	kuerzel?: string;
	bohneId?: number;
	getraenk?: Getraenk;
	seit?: Date;
	quelle?: Quelle;
};
export type Shot = Eintrag & { kurve: z.infer<typeof kurveSchema> | null };

const aeltere = z.object({ anzahl: z.number(), juengster: zeitpunktAusText.nullable() });

export function shot(id: string): Shot | null {
	return mitKurve(eintraegeLesen('shot.id = ?', id)[0]);
}

export function shotZuBestellung(bestellungId: number): string | null {
	return eintraegeLesen('bestellung_id = ?', bestellungId)[0]?.id ?? null;
}

export function verlauf({
	hoechstens,
	...filter
}: Verlaufsfilter & { hoechstens?: number } = {}): Eintrag[] {
	return gefilterte(filter, 'shot.kein_shot = 0', hoechstens);
}

export function herausgenommene(filter: Verlaufsfilter = {}): Eintrag[] {
	return gefilterte(filter, 'shot.kein_shot = 1');
}

export function aeltereShots({
	seit,
	...filter
}: Verlaufsfilter & { seit: Date }): { anzahl: number; juengster: Date } | null {
	const { bedingung, werte } = bedingungAus(filter, 'shot.kein_shot = 0 AND zeitpunkt < ?');
	const { anzahl, juengster } = aeltere.parse(
		datenbank()
			.prepare(
				`SELECT count(*) AS anzahl, max(zeitpunkt) AS juengster ${SHOTS_MIT_REZEPT}
				WHERE ${bedingung}`
			)
			.get(seit.toISOString(), ...werte)
	);
	return juengster && { anzahl, juengster };
}

export function juengsterVergleichbarer(besteRezeptversionId: number): GespeicherterShot | null {
	const ids = z.array(z.string()).parse(
		datenbank()
			.prepare(
				`SELECT id FROM shot WHERE rezeptversion_id = ? AND ${GUELTIG}
				ORDER BY zeitpunkt DESC, rowid DESC`
			)
			.pluck()
			.all(besteRezeptversionId)
	);
	const juengster = ids.find((id) => !bleibtAussenVor(id));
	return juengster === undefined ? null : shotVerlangen(juengster);
}

function gefilterte(filter: Verlaufsfilter, auswahl: string, hoechstens = OHNE_GRENZE): Eintrag[] {
	const { bedingung, werte } = bedingungAus(filter, auswahl);
	return juengsteLesen(hoechstens, bedingung, ...werte).map(mitAuffaellig);
}

function bedingungAus(
	{ kuerzel, bohneId, getraenk, seit, quelle }: Verlaufsfilter,
	auswahl: string
) {
	const filter = [
		['kuerzel = ?', kuerzel],
		['bohne_id = ?', bohneId],
		[`${HEUTIGES_GETRAENK} = ?`, getraenk],
		['zeitpunkt >= ?', seit?.toISOString()],
		['quelle = ?', quelle]
	] as const;
	const genannte = filter.flatMap(([bedingung, wert]) =>
		wert === undefined ? [] : [{ bedingung, wert }]
	);
	return {
		bedingung: [auswahl, ...genannte.map(({ bedingung }) => bedingung)].join(' AND '),
		werte: genannte.map(({ wert }) => wert)
	};
}

export function mitAuffaellig(gespeicherter: GespeicherterShot): Eintrag {
	return { ...gespeicherter, auffaellig: auffaelligLesen(gespeicherter.id) };
}

export function mitKurve(gespeicherter: GespeicherterShot | null | undefined): Shot | null {
	if (!gespeicherter) return null;
	const punkte = datenbank()
		.prepare('SELECT punkte FROM kurve WHERE shot_id = ?')
		.pluck()
		.get(gespeicherter.id);
	return {
		...mitAuffaellig(gespeicherter),
		kurve: punkte === undefined ? null : jsonAusText(kurveSchema).parse(punkte)
	};
}
