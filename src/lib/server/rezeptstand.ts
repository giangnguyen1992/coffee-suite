import { istErlaubterWert } from '#lib/shotwerte.ts';
import { suchen } from './bohnenkatalog';
import { claudesTippAus, istVormerkbar } from './nachfrage';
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
	| { ergebnis: 'claudes-tipp' }
	| { ergebnis: 'gab-es-schon'; rezeptversionId: number; nummer: number }
	| { ergebnis: 'shot-laeuft' | 'ausserhalb-der-grenzen' }
	| { ergebnis: 'ueberholt' };

export type Startquelle =
	| { art: 'andere-person'; name: string }
	| { art: 'eigenes-milchgetraenk' | 'startvorschlag' | 'tabelle' };

type Rezept = NonNullable<ReturnType<typeof rezeptbuch.rezept>>;
type Version = ReturnType<typeof rezeptbuch.rezeptversionen>[number];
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
	const getraenk = gesucht.getraenk ?? person.letztesGetraenk ?? 'milchgetraenk';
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
	const wirdAngeboten = rezeptbuch.wirdAngeboten(gesuchte);
	const naechste = wirdAngeboten ? naechsteVon(gesuchte, jetzt) : undefined;
	const gelesene = versionenLesen({ kuerzel, getraenk, bohneId }, naechste?.id, jetzt);
	const angaben = gelesene.versionen.find((version) => version.id === id);
	if (!angaben) throw new Error(`Der Rezeptversion ${id} fehlt ihr Rezept`);
	const shots = gelesene.shots.filter(({ rezeptversionId }) => rezeptversionId === id);
	return {
		person: { kuerzel, name: personenname(kuerzel) },
		getraenk,
		wirdAngeboten,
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
	if (naechsteVon(wahl, jetzt)?.id !== rezeptversionId) return UEBERHOLT;
	const besteDavor = rezeptbuch.rezept(wahl, jetzt)?.beste.id;
	const geaenderte = rezeptbuch.dosisAendern({ rezeptversionId, dosis, jetzt });
	if (geaenderte.ergebnis === 'ueberholt') return UEBERHOLT;
	if (geaenderte.ergebnis === 'ausserhalb-der-grenzen') {
		return { ergebnis: 'ausserhalb-der-grenzen' };
	}
	return einordnen(wahl, geaenderte.rezeptversionId, jetzt, besteDavor);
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
		naechsteVon(wahl, jetzt)?.id === rezeptversionId &&
		jetzige?.packungId === muehle.packungId &&
		jetzige.aenderungId === muehle.aenderungId &&
		jetzige.vorschlagId === muehle.vorschlagId &&
		jetzige.eingemahlen === muehle.eingemahlen;
	if (!istNochSo) return UEBERHOLT;
	const besteDavor = rezeptbuch.rezept(wahl, jetzt)?.beste.id;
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
			return einordnen(wahl, eingetragener.rezeptversionId, jetzt, besteDavor);
		default:
			return eingetragener satisfies never;
	}
}

export function tippProbieren(
	{ kennung, ...wahl }: Rezeptwahl & { kennung: string },
	jetzt: Date
): Aenderungsergebnis {
	if (!naechsteVon(wahl, jetzt)?.istBeste) return UEBERHOLT;
	const angenommener = rezeptbuch.tippAnnehmen({ ...wahl, kennung, jetzt });
	if (angenommener.ergebnis === 'ueberholt') return UEBERHOLT;
	return einordnen(wahl, angenommener.rezeptversionId, jetzt);
}

export function zurBestenMachen(rezeptversionId: number, jetzt: Date) {
	const ergebnis = rezeptbuch.besteWaehlen({ rezeptversionId, jetzt });
	return ergebnis === 'ueberholt' ? UEBERHOLT : ({ ergebnis: 'gewaehlt' } as const);
}

function einordnen(
	wahl: Rezeptwahl,
	rezeptversionId: number,
	jetzt: Date,
	besteDavor?: number
): Aenderungsergebnis {
	const { istBeste, nummer } = rezeptversionVerlangen(rezeptversionId);
	if (istBeste && besteDavor !== undefined && besteDavor !== rezeptversionId) {
		return { ergebnis: 'jetzt-beste' };
	}
	if (naechsteVon(wahl, jetzt)?.id === rezeptversionId) return { ergebnis: 'bereit' };
	if (istBeste) return { ergebnis: 'ist-beste' };
	const claudes = claudesTippAus(rezeptbuch.rezept(wahl, jetzt));
	return claudes?.rezeptversionId === rezeptversionId
		? { ergebnis: 'claudes-tipp' }
		: { ergebnis: 'gab-es-schon', rezeptversionId, nummer };
}

function naechsteVon(wahl: Rezeptwahl, jetzt: Date) {
	return rezeptbuch.naechsteVersion(wahl, jetzt)?.rezeptversion;
}

function rezeptversionVerlangen(id: number) {
	const gesuchte = rezeptbuch.rezeptversion(id);
	if (!gesuchte) throw new Error(`Die Rezeptversion ${id} gibt es nicht`);
	return gesuchte;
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
	const { rezept, naechste, versionen } = gelesenes;
	const kopf = rezeptversionVerlangen(naechste.id);
	const liegtAnders =
		dran?.uebertragung === 'aktiv' &&
		dran.kuerzel === wahl.kuerzel &&
		dran.getraenk === wahl.getraenk &&
		dran.bohneId === wahl.bohneId &&
		dran.rezeptversionId !== naechste.id;
	const werte = werteVon(kopf);
	const mutiges = mutigesLesen(rezept);
	const liegtDerVersuch =
		liegtAnders &&
		mutiges?.art === 'vorschlag' &&
		mutiges.entdecker.rezeptversionId === dran.rezeptversionId;
	return {
		wahl,
		mahlgradverlauf: werte.mahlgrad === null ? null : rezeptbuch.mahlgradverlauf(kopf.id, jetzt),
		kopf: {
			...werte,
			istBeste: kopf.istBeste,
			verhaeltnis: kopf.verhaeltnis,
			mahlgradVonClaude: werte.mahlgrad !== null && rezeptbuch.mahlgradVonClaude(kopf.id)
		},
		muehle: muehleLesen(kopf.packung),
		tipp: tippLesen(rezept, naechste, wahl, jetzt),
		mutiges: liegtDerVersuch ? null : mutiges,
		liegende: liegtAnders ? { nummer: dran.nummer, shotLaeuft: shot !== null } : null,
		versionen
	};
}

function rezeptLesen(wahl: Rezeptwahl, jetzt: Date) {
	const rezept = rezeptbuch.rezept(wahl, jetzt);
	const naechste = naechsteVon(wahl, jetzt);
	if (!rezept || !naechste) return null;
	return { rezept, naechste, versionen: versionenLesen(wahl, naechste.id, jetzt).versionen };
}

function versionenLesen(
	wahl: Parameters<typeof rezeptbuch.rezeptversionen>[0],
	naechsteId: number | undefined,
	jetzt: Date
) {
	const alle = rezeptbuch.rezeptversionen(wahl);
	const start = rezeptbuch.startherkunft(wahl);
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
			startquelle: version.nummer === 1 && start ? startquelleVon(start) : null,
			...ergebnisVon(version, naechsteId, duelle, shots)
		};
	});
	return { versionen, shots };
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
	naechsteId: number | undefined,
	duelle: rezeptbuch.Duell[],
	shots: rezeptbuch.Eintrag[]
): { ergebnis: Versionsergebnis; ergebnisVonClaude: boolean } {
	const ohneClaude = (ergebnis: Versionsergebnis) => ({ ergebnis, ergebnisVonClaude: false });
	if (naechsteId === id && !istBeste) return ohneClaude('als-naechstes');
	const ihre = duelle.filter(({ rezeptversionId }) => rezeptversionId === id);
	if (ihre.some((eines) => eines.zustand === 'offen' && rezeptbuch.kannEtwasAendern(eines))) {
		return ohneClaude('duell-offen');
	}
	const gueltige = shots.filter(({ verunglueckt, nurVerlauf }) => !verunglueckt && !nurVerlauf);
	for (const { shotId, folge, urteil, quelle } of ihre) {
		if (!gueltige.some((shot) => shot.id === shotId)) continue;
		const ergebnisVonClaude = quelle === 'claude';
		switch (folge) {
			case 'neue-beste':
				return { ergebnis: 'gewonnen', ergebnisVonClaude };
			case 'neues-ziel':
				return { ergebnis: 'gewonnen-mit-neuem-ziel', ergebnisVonClaude };
			case 'beste-bleibt':
				return { ergebnis: urteil === 'gleich' ? 'gleichstand' : 'verloren', ergebnisVonClaude };
			case 'nochmal':
			case null:
				break;
			default:
				return folge satisfies never;
		}
	}
	if (ihre.length > 0) return ohneClaude('ohne-urteil');
	if (herkunft === 'neues-ziel') return ohneClaude('im-duell-gewonnen');
	if (!shots.some(({ rezeptversionId }) => rezeptversionId === id)) {
		return ohneClaude('nie-getrunken');
	}
	return ohneClaude(nummer === 1 ? 'start' : 'ohne-duell');
}

function startquelleVon({
	herkunft,
	startRezeptversionId
}: Pick<Rezept, 'herkunft' | 'startRezeptversionId'>): Startquelle | null {
	const vorlage = startRezeptversionId ? rezeptbuch.rezeptversion(startRezeptversionId) : null;
	switch (herkunft) {
		case 'andere-person':
			return vorlage && { art: herkunft, name: personenname(vorlage.kuerzel) };
		case 'eigenes-milchgetraenk':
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

function mutigesLesen({ entdecker, packung }: Rezept) {
	if (entdecker) return { art: 'vorschlag' as const, entdecker };
	return packung && { art: 'frage' as const };
}

function tippLesen(rezept: Rezept, naechste: Version, wahl: Rezeptwahl, jetzt: Date) {
	const claudes = claudesTippAus(rezept);
	if (claudes) {
		return claudes.rezeptversionId === naechste.id
			? null
			: { art: claudes.art, tipp: claudes, kennung: claudes.kennung };
	}
	if (!naechste.istBeste) return null;
	const { tipp } = rezept;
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
