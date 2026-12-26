import { istErlaubterWert } from '#lib/shotwerte.ts';
import { suchen } from './bohnenkatalog';
import { istVormerkbar, kannEtwasAendern, vorgemerkteVersion } from './nachfrage';
import * as rezeptbuch from './rezeptbuch';
import * as theke from './theke';
import { bohnenname, lesezeit, shotdetails } from './verlaufsstand';

export type Rezeptwahl = Parameters<typeof rezeptbuch.rezept>[0];
export type Rezeptseite = NonNullable<ReturnType<typeof rezeptseite>>;
export type Rezepttafel = NonNullable<Rezeptseite['tafel']>;
export type Versionsseite = NonNullable<ReturnType<typeof versionsseite>>;
export type Versionsangaben = Rezepttafel['versionen'][number];
export type Versionsergebnis =
	| 'als-naechstes'
	| 'duell-offen'
	| 'gewonnen'
	| 'gewonnen-mit-neuem-ziel'
	| 'gleichstand'
	| 'verloren'
	| 'ohne-urteil'
	| 'im-duell-gewonnen'
	| 'nie-getrunken'
	| 'start'
	| 'ohne-duell';
export type Aenderungsergebnis =
	| { ergebnis: 'bereit' | 'jetzt-beste' | 'ist-beste' | 'mitgerueckt' | 'gewaehlt' }
	| { ergebnis: 'gab-es-schon'; rezeptversionId: number; nummer: number }
	| { ergebnis: 'shot-laeuft' | 'ausserhalb-der-grenzen' }
	| { ergebnis: 'ueberholt' };

type Rezept = NonNullable<ReturnType<typeof rezeptbuch.rezept>>;
type Version = ReturnType<typeof rezeptbuch.rezeptversionen>[number];
type Vorgemerkte = NonNullable<ReturnType<typeof vorgemerkteVersion>>;
type Muehle = Pick<theke.Muehle, 'packungId' | 'aenderungId' | 'vorschlagId' | 'eingemahlen'>;
type Tipp = Extract<rezeptbuch.Tipp, { art: 'tipp' }>;

const UEBERHOLT = { ergebnis: 'ueberholt' } as const;

export function rezeptseite(
	gesucht: { kuerzel: string; getraenk?: rezeptbuch.Getraenk; bohneId?: number },
	jetzt: Date
) {
	const { kuerzel } = gesucht;
	const gelesener = theke.stand(jetzt);
	const person = gelesener.personen.find((eine) => eine.kuerzel === kuerzel);
	if (!person?.figur) return null;
	const getraenk = gesucht.getraenk ?? person.letztesGetraenk ?? 'flat-white';
	const { bohne, bohnen } = bohnenWaehlen(kuerzel, gesucht.bohneId, person.letzteBohneId);
	return {
		person: { kuerzel, name: person.name },
		getraenk,
		bohne,
		bohnen,
		tafel: bohne && tafelLesen({ kuerzel, getraenk, bohneId: bohne.id }, gelesener, jetzt),
		gelesenUm: lesezeit()
	};
}

export function versionsseite(id: number, jetzt: Date) {
	const gesuchte = rezeptbuch.rezeptversion(id);
	if (!gesuchte) return null;
	const { kuerzel, getraenk, bohneId, packung } = gesuchte;
	const gelesenes = rezeptLesen({ kuerzel, getraenk, bohneId }, jetzt);
	const angaben = gelesenes?.versionen.find((version) => version.id === id);
	if (!gelesenes || !angaben) throw new Error(`Der Rezeptversion ${id} fehlt ihr Rezept`);
	const shots = gelesenes.shots.filter(({ rezeptversionId }) => rezeptversionId === id);
	return {
		person: { kuerzel, name: personenname(kuerzel) },
		getraenk,
		bohne: { id: bohneId, name: bohnenname(bohneId), istOffen: packung !== null },
		angaben,
		gezeichneter: gezeichnetenLesen(shots, jetzt),
		shots: shots.map(({ id: shotId, zeitpunkt, ertrag, laufzeit, sekundenDisplay }) => ({
			id: shotId,
			zeitpunkt,
			ertrag,
			laufzeit,
			sekundenDisplay
		})),
		jetzt,
		gelesenUm: lesezeit()
	};
}

export function dosisAendern(
	{ rezeptversionId, dosis, ...wahl }: Rezeptwahl & { rezeptversionId: number; dosis: number },
	jetzt: Date
): Aenderungsergebnis {
	if (vorgemerkteVersion(wahl, jetzt)?.id !== rezeptversionId) return UEBERHOLT;
	const duellIstMoeglich = kannDuellGeben(wahl, jetzt);
	const geaenderte = rezeptbuch.dosisAendern({ rezeptversionId, dosis, jetzt });
	if (geaenderte.ergebnis === 'ausserhalb-der-grenzen') {
		return { ergebnis: 'ausserhalb-der-grenzen' };
	}
	return geaenderteEinordnen(wahl, geaenderte.rezeptversionId, duellIstMoeglich, jetzt);
}

export function mahlgradAendern(
	{
		rezeptversionId,
		muehle,
		mahlgrad,
		...wahl
	}: Rezeptwahl & { rezeptversionId: number; muehle: Muehle; mahlgrad: number },
	jetzt: Date
): Aenderungsergebnis {
	if (theke.stand(jetzt).shot) return { ergebnis: 'shot-laeuft' };
	const jetzige = muehleLesen(rezeptbuch.rezeptversion(rezeptversionId)?.packung ?? null);
	const istNochSo =
		vorgemerkteVersion(wahl, jetzt)?.id === rezeptversionId &&
		jetzige?.packungId === muehle.packungId &&
		jetzige.aenderungId === muehle.aenderungId &&
		jetzige.vorschlagId === muehle.vorschlagId &&
		jetzige.eingemahlen === muehle.eingemahlen;
	if (!istNochSo) return UEBERHOLT;
	const duellIstMoeglich = kannDuellGeben(wahl, jetzt);
	const { packungId, vorschlagId } = muehle;
	const eintrag = { rezeptversionId, packungId, vorschlagId, kuerzel: wahl.kuerzel, mahlgrad };
	const eingetragener = rezeptbuch.mahlgradEintragen({ ...eintrag, quelle: 'app', jetzt });
	switch (eingetragener.ergebnis) {
		case 'ueberholt':
			return UEBERHOLT;
		case 'unveraendert':
			return { ergebnis: 'bereit' };
		case 'eingetragen':
			return { ergebnis: muehle.aenderungId === null ? 'bereit' : 'mitgerueckt' };
		case 'nur-dieses-rezept':
			return geaenderteEinordnen(wahl, eingetragener.rezeptversionId, duellIstMoeglich, jetzt);
		default:
			return eingetragener satisfies never;
	}
}

export function aufIstAktivEintragen(
	eintrag: Omit<Parameters<typeof theke.mahlgradEintragen>[0], 'jetzt'>,
	jetzt: Date
): ReturnType<typeof theke.mahlgradEintragen> {
	const bestellte = rezeptbuch.rezeptversion(eintrag.gesehen.rezeptversionId);
	const duellIstMoeglich = !bestellte || kannDuellGeben(bestellte, jetzt);
	const eingetragener = theke.mahlgradEintragen({ ...eintrag, jetzt });
	if (duellIstMoeglich || eingetragener.ergebnis !== 'umbestellt') return eingetragener;
	rezeptbuch.besteWaehlen({ rezeptversionId: eingetragener.rezeptversionId, jetzt });
	return { ...eingetragener, stand: theke.stand(jetzt) };
}

export function tippProbieren(
	{ kennung, ...wahl }: Rezeptwahl & { kennung: string },
	jetzt: Date
): Aenderungsergebnis {
	if (!vorgemerkteVersion(wahl, jetzt)?.istBeste) return UEBERHOLT;
	const angenommener = rezeptbuch.tippAnnehmen({ ...wahl, kennung, jetzt });
	if (angenommener.ergebnis === 'ueberholt') return UEBERHOLT;
	return einordnen(wahl, angenommener.rezeptversionId, jetzt);
}

export function zurBestenMachen(rezeptversionId: number, jetzt: Date) {
	rezeptbuch.besteWaehlen({ rezeptversionId, jetzt });
	return { ergebnis: 'gewaehlt' } as const;
}

function kannDuellGeben(wahl: Rezeptwahl, jetzt: Date): boolean {
	const grund = rezeptbuch.rezept(wahl, jetzt)?.alsNaechstes?.grund;
	return grund !== 'kein-vergleich' && grund !== 'nicht-eingemahlen';
}

function geaenderteEinordnen(
	wahl: Rezeptwahl,
	rezeptversionId: number,
	duellIstMoeglich: boolean,
	jetzt: Date
): Aenderungsergebnis {
	if (duellIstMoeglich) return einordnen(wahl, rezeptversionId, jetzt);
	rezeptbuch.besteWaehlen({ rezeptversionId, jetzt });
	return { ergebnis: 'jetzt-beste' };
}

function einordnen(wahl: Rezeptwahl, rezeptversionId: number, jetzt: Date): Aenderungsergebnis {
	if (vorgemerkteVersion(wahl, jetzt)?.id === rezeptversionId) return { ergebnis: 'bereit' };
	const vorhandene = rezeptbuch.rezeptversion(rezeptversionId);
	if (!vorhandene) throw new Error(`Die Rezeptversion ${rezeptversionId} gibt es nicht`);
	const { istBeste, nummer } = vorhandene;
	return istBeste
		? { ergebnis: 'ist-beste' }
		: { ergebnis: 'gab-es-schon', rezeptversionId, nummer };
}

function bohnenWaehlen(kuerzel: string, genannte: number | undefined, letzteOffene: number | null) {
	const alle = suchen();
	const rezepte = alle.flatMap(({ id }) => {
		const beginn = juengsterRezeptbeginn(kuerzel, id);
		return beginn ? [{ bohneId: id, beginn }] : [];
	});
	const hatRezept = (bohneId: number | null) => rezepte.some((eines) => eines.bohneId === bohneId);
	const [juengstes] = rezepte.toSorted((a, b) => b.beginn.getTime() - a.beginn.getTime());
	const naheliegende = hatRezept(letzteOffene) || !juengstes ? letzteOffene : juengstes.bohneId;
	const gezeigte =
		alle.find(({ id }) => id === genannte) ?? alle.find(({ id }) => id === naheliegende);
	const bohnen = alle
		.filter((eine) => eine === gezeigte || hatRezept(eine.id))
		.map(({ id, name, zustand }) => ({ id, name, istOffen: zustand === 'offen' }))
		.sort((a, b) => Number(b.istOffen) - Number(a.istOffen));
	return { bohne: bohnen.find(({ id }) => id === gezeigte?.id) ?? null, bohnen };
}

function juengsterRezeptbeginn(kuerzel: string, bohneId: number): Date | undefined {
	return rezeptbuch.getraenkSchema.options
		.flatMap((getraenk) => rezeptbuch.rezeptversionen({ kuerzel, bohneId, getraenk }).at(-1) ?? [])
		.map(({ angelegtAm }) => angelegtAm)
		.toSorted((a, b) => b.getTime() - a.getTime())[0];
}

function tafelLesen(wahl: Rezeptwahl, { dran, shot }: theke.Stand, jetzt: Date) {
	const gelesenes = rezeptLesen(wahl, jetzt);
	if (!gelesenes) return null;
	const { rezept, vorgemerkte, versionen } = gelesenes;
	const kopf = rezeptbuch.rezeptversion(vorgemerkte.id);
	if (!kopf) throw new Error(`Die Rezeptversion ${vorgemerkte.id} gibt es nicht`);
	const liegtAnders =
		dran?.uebertragung === 'aktiv' &&
		dran.kuerzel === wahl.kuerzel &&
		dran.getraenk === wahl.getraenk &&
		dran.bohneId === wahl.bohneId &&
		dran.rezeptversionId !== vorgemerkte.id;
	const werte = werteVon(kopf);
	return {
		wahl,
		mahlgradverlauf: werte.mahlgrad === null ? null : rezeptbuch.mahlgradverlauf(kopf.id, jetzt),
		kopf: { ...werte, istBeste: kopf.istBeste, verhaeltnis: kopf.verhaeltnis },
		muehle: muehleLesen(kopf.packung),
		tipp: vorgemerkte.istBeste ? tippLesen(rezept, wahl, jetzt) : null,
		liegende: liegtAnders ? { nummer: dran.nummer, shotLaeuft: shot !== null } : null,
		versionen
	};
}

function rezeptLesen(wahl: Rezeptwahl, jetzt: Date) {
	const rezept = rezeptbuch.rezept(wahl, jetzt);
	const vorgemerkte = vorgemerkteVersion(wahl, jetzt);
	if (!rezept || !vorgemerkte) return null;
	const alle = rezeptbuch.rezeptversionen(wahl);
	const shots = rezeptbuch.verlauf({ kuerzel: wahl.kuerzel });
	const duelle = rezeptbuch.duelle(wahl, jetzt);
	const versionen = alle.map((version) => {
		const { herkunft, begruendung, angelegtAm, istBeste, vorgaengerId } = version;
		const vorgaenger = alle.find(({ id }) => id === vorgaengerId);
		return {
			...werteVon(version),
			herkunft,
			begruendung,
			angelegtAm,
			istBeste,
			vorgaenger: vorgaenger ? werteVon(vorgaenger) : null,
			startquelle: version.nummer === 1 ? startquelleVon(rezept) : null,
			ergebnis: ergebnisVon(version, vorgemerkte, duelle, shots)
		};
	});
	return { rezept, vorgemerkte, versionen, shots };
}

function werteVon(version: Omit<Version, 'packung'>) {
	const { id, nummer, dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad } = version;
	const istZeigbar = mahlgrad !== null && istErlaubterWert('mahlgrad', mahlgrad);
	return {
		id,
		nummer,
		dosis,
		verhaeltnis,
		ertrag,
		temperatur,
		druckverlauf,
		mahlgrad: istZeigbar ? mahlgrad : null
	};
}

function ergebnisVon(
	{ id, nummer, istBeste, herkunft }: Version,
	vorgemerkte: Vorgemerkte,
	duelle: rezeptbuch.Duell[],
	shots: rezeptbuch.Eintrag[]
): Versionsergebnis {
	if (vorgemerkte.id === id && !istBeste) return 'als-naechstes';
	const ihre = duelle.filter(({ rezeptversionId }) => rezeptversionId === id);
	if (ihre.some((eines) => eines.zustand === 'offen' && kannEtwasAendern(eines))) {
		return 'duell-offen';
	}
	const gueltige = shots.filter(({ verunglueckt, nurVerlauf }) => !verunglueckt && !nurVerlauf);
	for (const { shotId, folge, urteil } of ihre) {
		if (!gueltige.some((shot) => shot.id === shotId)) continue;
		switch (folge) {
			case 'neue-beste':
				return 'gewonnen';
			case 'neues-ziel':
				return 'gewonnen-mit-neuem-ziel';
			case 'beste-bleibt':
				return urteil === 'gleich' ? 'gleichstand' : 'verloren';
			case 'nochmal':
			case null:
				break;
			default:
				return folge satisfies never;
		}
	}
	if (ihre.length > 0) return 'ohne-urteil';
	if (herkunft === 'neues-ziel') return 'im-duell-gewonnen';
	if (!shots.some(({ rezeptversionId }) => rezeptversionId === id)) return 'nie-getrunken';
	return nummer === 1 ? 'start' : 'ohne-duell';
}

function startquelleVon({ herkunft, startRezeptversionId }: Rezept): theke.Startquelle | null {
	const vorlage = startRezeptversionId ? rezeptbuch.rezeptversion(startRezeptversionId) : null;
	switch (herkunft) {
		case 'eigenes-milchgetraenk':
			return vorlage && { art: herkunft, getraenk: vorlage.getraenk };
		case 'andere-person':
			return vorlage && { art: herkunft, name: personenname(vorlage.kuerzel) };
		case 'startvorschlag':
		case 'tabelle':
			return { art: herkunft };
		default:
			return herkunft satisfies never;
	}
}

function personenname(kuerzel: string): string {
	const gesuchte = rezeptbuch.ueberblick().find((person) => person.kuerzel === kuerzel);
	if (!gesuchte) throw new Error(`Die Person ${kuerzel} gibt es nicht`);
	return gesuchte.name;
}

function tippLesen({ tipp }: Rezept, wahl: Rezeptwahl, jetzt: Date) {
	const kennungVon = (angebot: Tipp) =>
		istVormerkbar(angebot, wahl, jetzt) ? angebot.kennung : null;
	switch (tipp?.art) {
		case 'tipp':
			return { art: tipp.art, tipp, kennung: kennungVon(tipp) };
		case 'steht': {
			const { art, grund, weiter } = tipp;
			return { art, grund, kennung: weiter && kennungVon(weiter) };
		}
		case 'regler-fehlen':
		case 'duell-offen':
		case undefined:
			return null;
		default:
			return tipp satisfies never;
	}
}

function muehleLesen(packung: Rezept['packung']): Muehle | null {
	if (!packung) return null;
	const { id, letzteAenderung, vorschlag, eingemahlen } = packung;
	return {
		packungId: id,
		aenderungId: letzteAenderung?.id ?? null,
		vorschlagId: vorschlag?.id ?? null,
		eingemahlen
	};
}

function gezeichnetenLesen(shots: rezeptbuch.Eintrag[], jetzt: Date) {
	for (const { id, verunglueckt, nurVerlauf } of shots) {
		const details = verunglueckt || nurVerlauf ? null : shotdetails(id, jetzt);
		if (details?.kurve) {
			const { kurve, zeitpunkt, zielmenge, druckverlauf, vergleich } = details;
			return { kurve, zeitpunkt, zielmenge, druckverlauf, vergleich };
		}
	}
	return null;
}
