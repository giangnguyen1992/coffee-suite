import { MINUTE } from '#lib/dauer.ts';
import { heutigesGetraenk } from '#lib/getraenke.ts';
import { istErlaubterWert } from '#lib/shotwerte.ts';
import { offeneBestellungen, type Bestellung } from './bestellung';
import { grundwertAm, mitAbstand } from './grundwert';
import type { Korrektur } from './korrektur';
import { mahlgradWaehrend } from './mahlgradWaehrend';
import { bohneVerlangen, damalsOffenePackung } from './packung';
import { personVerlangen } from './person';
import {
	damalsBesteRezeptversion,
	gespeicherteLesen,
	istVomSelbenRezept,
	rezeptversionLesen,
	type Gespeicherte,
	type Rezeptwahl
} from './rezeptversion';
import { eintraegeLesen, juengsteLesen, type GespeicherterShot } from './shot';
import { shotEintragen } from './shotEintragen';
import { istNieProbierterVersuch } from './tipp';
import { HEUTIGES_GETRAENK } from './weggefallen';
import { gespeichertesGetraenkSchema, type GespeichertesGetraenk } from './werte';

const BESTELLUNG_NAH = 30 * MINUTE;
const DERSELBE_BIS = 2 * MINUTE;

export type Nachtrag = Rezeptwahl & { zeitpunkt?: Date; rezeptversionId?: number };

export type Nachtragsabsage =
	| { ergebnis: 'schon-eingetragen'; shotId: string; keinShot: boolean }
	| { ergebnis: 'andere-version-bestellt'; bestellteId: number }
	| {
			ergebnis:
				| 'in-der-zukunft'
				| 'keine-packung-offen'
				| 'damals-kein-rezept'
				| 'fremde-version'
				| 'version-zu-jung'
				| 'nie-probierter-versuch'
				| 'mahlgrad-fehlt';
	  };

type Grundlage = {
	version: Gespeicherte;
	packungId: number;
	bestellungId: number | null;
	zeitpunkt: Date;
	mahlgrad: number | null;
};

export function shotNachtragen({
	kuerzel,
	bohneId,
	getraenk,
	zeitpunkt: genannter,
	rezeptversionId,
	verunglueckt,
	jetzt,
	...werte
}: Nachtrag & Korrektur & { verunglueckt: boolean; jetzt: Date }):
	| { ergebnis: 'gespeichert'; shotId: string }
	| Nachtragsabsage {
	personVerlangen(kuerzel);
	bohneVerlangen(bohneId);
	const wahl = { kuerzel, bohneId, getraenk };
	const zeitpunkt = genannter ?? jetzt;
	if (zeitpunkt > jetzt) return { ergebnis: 'in-der-zukunft' };
	const shotIdMit = (name: GespeichertesGetraenk) =>
		`claude-${kuerzel}-${bohneId}-${name}-${Math.floor(zeitpunkt.getTime() / MINUTE)}`;
	const shotId = shotIdMit(getraenk);
	const [wiederholter] = gespeichertesGetraenkSchema.options
		.filter((name) => heutigesGetraenk(name) === getraenk)
		.flatMap((name) => eintraegeLesen('shot.id = ?', shotIdMit(name)));
	if (wiederholter) return schonEingetragen(wiederholter);

	const bestellung = bestellungFinden(wahl, zeitpunkt, jetzt);
	const grundlage = bestellung
		? ausBestellung(bestellung, rezeptversionId, jetzt)
		: ohneBestellung(wahl, rezeptversionId, zeitpunkt);
	if ('ergebnis' in grundlage) return grundlage;
	const derselbe = getrunkenenFinden(wahl, grundlage.zeitpunkt);
	if (derselbe) return schonEingetragen(derselbe);
	const mahlgrad = werte.mahlgrad ?? grundlage.mahlgrad;
	if (mahlgrad === null) return { ergebnis: 'mahlgrad-fehlt' };

	const { version, packungId, bestellungId } = grundlage;
	const { ergebnis } = shotEintragen({
		id: shotId,
		rezeptversionId: version.id,
		packungId,
		bestellungId,
		zeitpunkt: grundlage.zeitpunkt,
		mahlgrad,
		dosis: version.dosis,
		ertrag: werte.ertrag ?? null,
		laufzeit: werte.laufzeit ?? null,
		sekundenDisplay: werte.sekundenDisplay ?? null,
		werteVon: 'hand',
		kurve: null,
		quelle: 'claude',
		verunglueckt: verunglueckt || undefined,
		jetzt
	});
	if (ergebnis !== 'gespeichert') throw new Error(`Beim Nachtragen von ${shotId} kam ${ergebnis}`);
	return { ergebnis, shotId };
}

function schonEingetragen({ id, keinShot }: GespeicherterShot): Nachtragsabsage {
	return { ergebnis: 'schon-eingetragen', shotId: id, keinShot };
}

function bestellungFinden(wahl: Rezeptwahl, zeitpunkt: Date, jetzt: Date): Bestellung | undefined {
	const abstand = ({ angetipptAm }: Bestellung) =>
		Math.abs(angetipptAm.getTime() - zeitpunkt.getTime());
	return offeneBestellungen(jetzt)
		.filter(
			(bestellung) =>
				istVomSelbenRezept(bestellung, wahl) &&
				abstand(bestellung) <= BESTELLUNG_NAH &&
				(bestellung.zustand !== 'aktiv' || bestellung.angetipptAm <= endeDerMinute(zeitpunkt))
		)
		.toSorted((eine, andere) => abstand(eine) - abstand(andere))[0];
}

function ausBestellung(
	bestellung: Bestellung,
	genannteId: number | undefined,
	jetzt: Date
): Grundlage | Nachtragsabsage {
	const { id: bestellungId, rezeptversionId, packungId, zustand, angetipptAm } = bestellung;
	if (genannteId !== undefined && genannteId !== rezeptversionId) {
		return { ergebnis: 'andere-version-bestellt', bestellteId: rezeptversionId };
	}
	return {
		version: rezeptversionLesen(rezeptversionId),
		packungId,
		bestellungId,
		zeitpunkt: zustand === 'aktiv' ? jetzt : angetipptAm,
		mahlgrad: mahlgradWaehrend(bestellung, jetzt)
	};
}

function ohneBestellung(
	wahl: Rezeptwahl,
	genannteId: number | undefined,
	zeitpunkt: Date
): Grundlage | Nachtragsabsage {
	const bis = endeDerMinute(zeitpunkt);
	const packungId = damalsOffenePackung(wahl.bohneId, zeitpunkt, bis);
	if (packungId === null) return { ergebnis: 'keine-packung-offen' };
	const damalsBeste = damalsBesteRezeptversion(wahl, bis);
	if (!damalsBeste) return { ergebnis: 'damals-kein-rezept' };
	const version =
		genannteId === undefined
			? damalsBeste
			: gespeicherteLesen('rezeptversion.id = ?', genannteId)[0];
	if (!version || !istVomSelbenRezept(version, wahl)) return { ergebnis: 'fremde-version' };
	if (version.angelegtAm > bis) return { ergebnis: 'version-zu-jung' };
	if (istNieProbierterVersuch(version.id)) return { ergebnis: 'nie-probierter-versuch' };
	const grundwert = grundwertAm(packungId, bis);
	const damaliger = grundwert === null ? null : mitAbstand(grundwert, version.mahlgradAbstand);
	const istEinstellbar = damaliger !== null && istErlaubterWert('mahlgrad', damaliger);
	return {
		version,
		packungId,
		bestellungId: null,
		zeitpunkt,
		mahlgrad: istEinstellbar ? damaliger : null
	};
}

function getrunkenenFinden(
	{ kuerzel, bohneId, getraenk }: Rezeptwahl,
	zeitpunkt: Date
): GespeicherterShot | undefined {
	const um = (millisekunden: number) => new Date(zeitpunkt.getTime() + millisekunden).toISOString();
	return juengsteLesen(
		1,
		`kuerzel = ? AND bohne_id = ? AND ${HEUTIGES_GETRAENK} = ? AND verunglueckt = 0 AND kein_shot = 0
			AND zeitpunkt BETWEEN ? AND ?`,
		kuerzel,
		bohneId,
		getraenk,
		um(-DERSELBE_BIS),
		um(DERSELBE_BIS)
	)[0];
}

function endeDerMinute(zeitpunkt: Date): Date {
	return new Date((Math.floor(zeitpunkt.getTime() / MINUTE) + 1) * MINUTE - 1);
}
