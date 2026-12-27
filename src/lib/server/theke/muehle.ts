import { z } from 'zod';
import { istErlaubterWert } from '#lib/shotwerte.ts';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import {
	getraenkSchema,
	HEUTIGES_GETRAENK,
	rezeptversionen,
	roestgradSchema,
	type Bestellung,
	type rezeptversion
} from '../rezeptbuch';

type Bestellte = NonNullable<ReturnType<typeof rezeptversion>>;
type Packung = NonNullable<Bestellte['packung']>;
type Aenderung = NonNullable<Packung['letzteAenderung']>;

export type Mitrueckgrund =
	| 'gealtert'
	| 'groeber'
	| 'beim-einmahlen'
	| 'neue-packung'
	| 'zurueckgestellt';
type Rueckweg = { mahlgrad: number } & (
	| { art: 'zur-besten'; rezeptversionId: number }
	| { art: 'aenderung'; aenderungId: number }
);
export type Muehle = NonNullable<ReturnType<typeof muehleLesen>>;

const vorlagen = z.object({ bohne: z.string(), roestgrad: roestgradSchema });
const ausloeser = z.object({ person: z.string(), getraenk: getraenkSchema });
const zahl = z.number().optional();

export function muehleLesen({ packungId, rezeptversionId }: Bestellung, bestellte: Bestellte) {
	const { packung, istVersuch } = bestellte;
	if (packung?.id !== packungId) return null;
	const { eingemahlen, vorschlag, letzteAenderung } = packung;
	const kennungen = {
		packungId,
		aenderungId: letzteAenderung?.id ?? null,
		vorschlagId: vorschlag?.id ?? null,
		eingemahlen,
		istVersuch
	};
	const nichts = {
		ersterVorschlag: null,
		vorschlag: null,
		umstellenVon: null,
		mitgerueckt: null,
		passtSo: false,
		zurueck: null
	};
	if (!letzteAenderung) {
		return { ...kennungen, ...nichts, ersterVorschlag: ersterVorschlag(packung) };
	}
	if (!istErlaubterWert('mahlgrad', letzteAenderung.auf)) return { ...kennungen, ...nichts };
	const angebotener = vorschlagLesen(vorschlag);
	const gezeigte = {
		...kennungen,
		...nichts,
		umstellenVon: umstellenVon(letzteAenderung.auf),
		mitgerueckt: mitgerueckt(bestellte, packung, letzteAenderung)
	};
	if (istVersuch) return gezeigte;
	return {
		...gezeigte,
		vorschlag: angebotener,
		passtSo: vorschlag
			? angebotener === null
			: !eingemahlen && istBestaetigbar(rezeptversionId, packungId, letzteAenderung.auf),
		zurueck: rueckwegFinden(bestellte)?.mahlgrad ?? null
	};
}

function ersterVorschlag({ ersterMahlgrad }: Packung) {
	if (!ersterMahlgrad || !istErlaubterWert('mahlgrad', ersterMahlgrad.mahlgrad)) return null;
	const { mahlgrad, bohneId, gleicherRoestgrad } = ersterMahlgrad;
	const { bohne, roestgrad } = vorlagen.parse(
		datenbank().prepare('SELECT name AS bohne, roestgrad FROM bohne WHERE id = ?').get(bohneId)
	);
	return { mahlgrad, bohne, roestgrad: gleicherRoestgrad ? roestgrad : null };
}

function vorschlagLesen(vorschlag: Packung['vorschlag']) {
	if (!vorschlag || !istErlaubterWert('mahlgrad', vorschlag.auf)) return null;
	const { auf: mahlgrad } = vorschlag;
	if (vorschlag.herkunft === 'claude') {
		return { mahlgrad, herkunft: vorschlag.herkunft, begruendung: vorschlag.begruendung };
	}
	const { herkunft, begruendung, shotId } = vorschlag;
	const zeile = datenbank()
		.prepare(
			`SELECT person.name AS person, ${HEUTIGES_GETRAENK} AS getraenk
			FROM shot
			JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
			JOIN rezept ON rezept.id = rezept_id
			JOIN person ON person.id = person_id
			WHERE shot.id = ?`
		)
		.get(shotId);
	return { mahlgrad, herkunft, begruendung, ...ausloeser.parse(zeile) };
}

function umstellenVon(eingetragener: number): number | null {
	const letzter = zahl.parse(
		datenbank()
			.prepare(
				'SELECT mahlgrad FROM shot WHERE kein_shot = 0 ORDER BY zeitpunkt DESC, rowid DESC LIMIT 1'
			)
			.pluck()
			.get()
	);
	return letzter === undefined || letzter === eingetragener ? null : letzter;
}

function mitgerueckt({ id, angelegtAm }: Bestellte, packung: Packung, letzte: Aenderung) {
	if (angelegtAm > letzte.geaendertAm) return null;
	const grund = mitrueckgrund(packung, letzte);
	const von = letzterUmgerechnet(id, 'bestellte.rezept_id = getrunkene.rezept_id');
	return von === undefined || von === letzte.auf || !grund ? null : { von, grund };
}

function letzterUmgerechnet(rezeptversionId: number, auswahl: string, ...werte: number[]) {
	return zahl.parse(
		datenbank()
			.prepare(
				`SELECT shot.mahlgrad + (bestellte.mahlgrad_abstand - getrunkene.mahlgrad_abstand)
				FROM shot
				JOIN rezeptversion AS getrunkene ON getrunkene.id = shot.rezeptversion_id
				JOIN rezeptversion AS bestellte ON bestellte.id = ?
				WHERE kein_shot = 0 AND ${auswahl}
				ORDER BY zeitpunkt DESC, shot.rowid DESC LIMIT 1`
			)
			.pluck()
			.get(rezeptversionId, ...werte)
	);
}

function mitrueckgrund({ id, eingemahlen }: Packung, letzte: Aenderung): Mitrueckgrund | null {
	switch (letzte.grund) {
		case 'erster':
			return null;
		case 'neue-packung':
			return 'neue-packung';
		case 'zurueck':
			return 'zurueckgestellt';
		case 'einmahlen':
			return 'beim-einmahlen';
		case 'vorschlag': {
			const eingemahlenAm = zeitpunktAusText
				.nullable()
				.parse(
					datenbank().prepare('SELECT eingemahlen_am FROM packung WHERE id = ?').pluck().get(id)
				);
			if (!eingemahlen || !eingemahlenAm || letzte.geaendertAm <= eingemahlenAm)
				return 'beim-einmahlen';
			return letzte.von !== null && letzte.auf < letzte.von ? 'gealtert' : 'groeber';
		}
		default:
			return letzte.grund satisfies never;
	}
}

function istBestaetigbar(rezeptversionId: number, packungId: number, eingetragener: number) {
	const auswahl = 'packung_id = ? AND verunglueckt = 0';
	return letzterUmgerechnet(rezeptversionId, auswahl, packungId) === eingetragener;
}

export function rueckwegFinden(bestellte: Bestellte): Rueckweg | null {
	const { rezeptversionId, mahlgrad } = besteVon(bestellte);
	const letzte = bestellte.packung?.letzteAenderung;
	if (!letzte || mahlgrad === null) return null;
	const { von, auf, grund, id: aenderungId } = letzte;
	if (mahlgrad !== auf) {
		return istErlaubterWert('mahlgrad', mahlgrad)
			? { art: 'zur-besten', mahlgrad, rezeptversionId }
			: null;
	}
	const hatWertDavor = grund !== 'erster' && grund !== 'neue-packung';
	return hatWertDavor && von !== null && istErlaubterWert('mahlgrad', von)
		? { art: 'aenderung', mahlgrad: von, aenderungId }
		: null;
}

function besteVon(bestellte: Bestellte) {
	const beste = rezeptversionen(bestellte).find(({ istBeste }) => istBeste);
	if (!beste) throw new Error(`Zur Rezeptversion ${bestellte.id} fehlt die beste`);
	return { rezeptversionId: beste.id, mahlgrad: beste.mahlgrad };
}
