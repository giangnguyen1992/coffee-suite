import { isDeepStrictEqual } from 'node:util';
import { offeneZeugnisse, type OffenesZeugnis } from './geschmack';
import {
	duell,
	kannEtwasAendern,
	mahlgradVonClaude,
	nachfrageart,
	naechsteVersion,
	nochmalAngebot,
	rezept,
	rezeptversion,
	rezeptversionen,
	shot,
	shotAendern,
	shothinweise,
	tippAnnehmen,
	wirdAngeboten,
	type Annahmeergebnis,
	type Duell,
	type Nochmal,
	type Shot,
	type Shotaenderung,
	type Shothinweis,
	type Tipp
} from './rezeptbuch';
import type { Dran, Stand } from './theke';
import { bohnenname, lesezeit, rezeptVon } from './verlaufsstand';

type Rezeptwahl = Parameters<typeof rezept>[0];
type Rezept = NonNullable<ReturnType<typeof rezept>>;
type Einstellungen = Pick<Rezept['beste'], 'dosis' | 'verhaeltnis' | 'temperatur' | 'druckverlauf'>;
type Angebot = Extract<Tipp, { art: 'tipp' }>;
type Claudetipp = Extract<Angebot, { von: 'claude' }>;
type Grund<Feld extends 'alsNaechstes' | 'mengenhinweis'> = NonNullable<Rezept[Feld]>['grund'];

export type Regler = 'staerke' | 'geschmack';
export type Rezeptwerte = ReturnType<typeof werteVon>;
export type Getrunkener = ReturnType<typeof getrunkenLesen>;
export type Nachfrage = NonNullable<ReturnType<typeof nachfrage>>;
export type Reglernachfrage = Exclude<Nachfrage, { art: 'hinweis' }>;
type OffeneNachfrage = ReturnType<typeof kurzfassen>;
export type Tippgrund = Extract<Angebot, { von: 'regeln' }>['grund'];
export type Stehtgrund = Extract<Tipp, { art: 'steht' }>['grund'];
export type Naechstengrund = Grund<'alsNaechstes'>;
export type Mengenhinweis = Pick<NonNullable<Rezept['mengenhinweis']>, 'menge' | 'grund'>;
export type Karte =
	| { art: 'tipp'; tipp: Angebot; istVormerkbar: boolean }
	| {
			art: 'steht';
			grund: Stehtgrund;
			weiter: { kennung: string; istVormerkbar: boolean } | null;
	  }
	| { art: 'regler-fehlen'; istDieser: boolean }
	| ({ art: 'nochmal' } & Nochmal)
	| ({ art: 'menge' } & Mengenhinweis)
	| { art: 'als-naechstes'; grund: Naechstengrund }
	| { art: 'gemerkt' };

const RECHENREST = 1e-9;

export function mitNachfragen(stand: Stand, jetzt: Date) {
	return {
		...stand,
		personen: stand.personen.map((person) => ({
			...person,
			nachfragen: nachfragenAn(person, jetzt)
		})),
		dran: stand.dran && {
			...stand.dran,
			zumProbieren: zumProbierenLesen(stand.dran, jetzt),
			claudesTipp: neuenTippLesen(stand.dran, jetzt),
			mutiges: mutigesLesen(stand.dran, jetzt),
			mahlgradVonClaude:
				stand.dran.mahlgrad.art === 'eingetragen' && mahlgradVonClaude(stand.dran.rezeptversionId)
		},
		gelesenUm: lesezeit()
	};
}

export function vorgemerkt(
	wahl: Rezeptwahl,
	jetzt: Date
): { art: 'duell'; shotId: string } | { art: 'version'; rezeptversionId: number | undefined } {
	const { offenesDuell, rezeptversion: naechste } = naechsteVersion(wahl, jetzt) ?? {};
	if (offenesDuell) return { art: 'duell', shotId: offenesDuell };
	return { art: 'version', rezeptversionId: naechste?.id };
}

export function claudesTippProbieren(
	{ kennung, ...wahl }: Rezeptwahl & { kennung: string },
	jetzt: Date
): Annahmeergebnis | { ergebnis: 'nachfrage'; shotId: string } {
	const naechstes = vorgemerkt(wahl, jetzt);
	if (naechstes.art === 'duell') return { ergebnis: 'nachfrage', shotId: naechstes.shotId };
	return tippAnnehmen({ ...wahl, kennung, jetzt });
}

export function claudesTippAus(gelesenes: Pick<Rezept, 'tipp'> | null): Claudetipp | null {
	const tipp = gelesenes?.tipp;
	return tipp?.art === 'tipp' && tipp.von === 'claude' ? tipp : null;
}

export function shotAendernUndNaechstesNennen(
	eingabe: Parameters<typeof shotAendern>[0] & { jetzt: Date }
): Shotaenderung {
	const aenderung = shotAendern(eingabe);
	const genannte = aenderung.alsNaechstes?.nachher;
	const geaenderter = shot(eingabe.id);
	if (!genannte || !geaenderter || !wirdAngeboten(geaenderter)) return aenderung;
	const naechste = naechsteVersion(geaenderter, eingabe.jetzt)?.rezeptversion;
	const kommtDran = naechste?.id === genannte.rezeptversionId;
	return kommtDran ? aenderung : { ...aenderung, alsNaechstes: null };
}

export function nachfrage({ kuerzel, shotId }: { kuerzel: string; shotId: string }, jetzt: Date) {
	const neuer = shot(shotId);
	if (!neuer || !wirdAngeboten(neuer) || neuer.kuerzel !== kuerzel) return null;
	const seinRezept = rezept(neuer, jetzt);
	if (!seinRezept) return null;
	const { getraenk, bohneId, rezeptversionId, staerke, geschmack } = neuer;
	const naechste = naechsteVersion(neuer, jetzt);
	const naechsteId = naechste?.rezeptversion.id ?? null;
	const getrunkene = {
		shotId,
		kuerzel,
		getraenk,
		bohneId,
		bohne: bohnenname(bohneId),
		rezeptversionId,
		istVersuch: rezeptVon(neuer).istVersuch,
		neuer: getrunkenLesen(neuer),
		kommtNochmal: naechsteId === rezeptversionId,
		wartendeId: naechste?.grund === 'von-hand' ? naechsteId : null,
		jetzt
	};
	const gefragtes = nachfrageart(shotId, jetzt);
	if (!gefragtes) return null;
	if (gefragtes.art === 'hinweis') return { ...getrunkene, ...gefragtes };

	const offene = {
		...getrunkene,
		regler: { staerke, geschmack } satisfies Record<Regler, number | null>,
		beste: { rezeptversionId: seinRezept.beste.id, ...werteVon(seinRezept.beste) },
		karte: nochmalLesen(shotId, jetzt) ?? karteLesen(neuer, seinRezept, naechsteId, jetzt)
	};
	if (gefragtes.art === 'regler') return { ...offene, art: gefragtes.art };
	return { ...offene, art: gefragtes.art, duell: duellLesen(gefragtes.duell, neuer) };
}

function nachfragenAn(
	{ kuerzel, bestellungen, duelle: offene, reglerfragen }: Stand['personen'][number],
	jetzt: Date
): Record<'duell' | 'regler', OffeneNachfrage | null> & {
	hinweis: (OffeneNachfrage & Shothinweis) | null;
	zeugnis: OffenesZeugnis | null;
} {
	const gefragtes = offene.find(kannEtwasAendern);
	const ohneDuell = reglerfragen.find(({ shotId }) => !duell(shotId, jetzt));
	const hinweise = shothinweise(kuerzel, jetzt).filter(
		({ shot: getrunkener, hinweis }) =>
			hinweis.art !== 'verunglueckt' ||
			!bestellungen.some(
				({ bohneId, getraenk }) =>
					bohneId === getrunkener.bohneId && getraenk === getrunkener.getraenk
			)
	);
	const mitKnopf = hinweise.find(({ hinweis }) => hatKnopf(hinweis));
	const gezeigter = mitKnopf ?? (ohneDuell ? undefined : hinweise[0]);
	return {
		duell: gefragtes ? kurzfassen(gefragtes) : null,
		regler: ohneDuell && !mitKnopf ? kurzfassen(ohneDuell) : null,
		hinweis: gezeigter
			? { ...kurzfassen({ shotId: gezeigter.shot.id, ...gezeigter.shot }), ...gezeigter.hinweis }
			: null,
		zeugnis: offeneZeugnisse({ kuerzel })[0] ?? null
	};
}

function hatKnopf(hinweis: Shothinweis): boolean {
	return hinweis.art === 'verunglueckt' || hinweis.kannDochZaehlen;
}

function kurzfassen({
	shotId,
	getraenk,
	zeitpunkt
}: Pick<Duell & Rezeptwahl, 'shotId' | 'getraenk' | 'zeitpunkt'>) {
	return { shotId, getraenk, zeitpunkt };
}

export function istVormerkbar(tipp: Angebot, wahl: Rezeptwahl, jetzt: Date): boolean {
	if (tipp.von === 'claude') return false;
	const gleiche = rezeptversionen(wahl).find((eine) => !eine.istVersuch && sindGleich(eine, tipp));
	return !gleiche || gleiche.id === naechsteVersion(wahl, jetzt)?.rezeptversion.id;
}

function sindGleich(eine: Einstellungen, andere: Einstellungen): boolean {
	return (
		eine.dosis === andere.dosis &&
		Math.abs(eine.verhaeltnis - andere.verhaeltnis) < RECHENREST &&
		eine.temperatur === andere.temperatur &&
		isDeepStrictEqual(eine.druckverlauf, andere.druckverlauf)
	);
}

function zumProbierenLesen({ rezeptversionId, uebertragung, ...wahl }: Dran, jetzt: Date) {
	const beste = rezept(wahl, jetzt)?.beste;
	const liegende = rezeptversion(rezeptversionId);
	if (uebertragung !== 'aktiv' || !beste || !liegende || liegende.istBeste) return null;
	const { istVersuch } = liegende;
	const naechste = istVersuch ? naechsteVersion(wahl, jetzt)?.rezeptversion : null;
	const bisherige = naechste ?? beste;
	return {
		istVersuch,
		bisherigeId: bisherige.id,
		bisherige: werteVon(bisherige),
		neue: werteVon(liegende)
	};
}

function neuenTippLesen({ rezeptversionId, uebertragung, ...wahl }: Dran, jetzt: Date) {
	const tipp = claudesTippAus(rezept(wahl, jetzt));
	const liegende = rezeptversion(rezeptversionId);
	if (uebertragung !== 'aktiv' || !liegende || !tipp || tipp.rezeptversionId === rezeptversionId) {
		return null;
	}
	return { tipp, liegende: werteVon(liegende) };
}

function mutigesLesen({ rezeptversionId, uebertragung, muehle, ...wahl }: Dran, jetzt: Date) {
	const gelesenes = rezept(wahl, jetzt);
	const liegende = rezeptversion(rezeptversionId);
	if (uebertragung !== 'aktiv' || !gelesenes || !liegende) return null;
	const { entdecker, versuchWartetAuf } = gelesenes;
	if (entdecker) {
		if (entdecker.rezeptversionId === rezeptversionId) return null;
		return { art: 'vorschlag' as const, entdecker, liegende: werteVon(liegende) };
	}
	const istPlatz = liegende.istBeste && !claudesTippAus(gelesenes) && !muehle?.vorschlag;
	return istPlatz && versuchWartetAuf === null ? { art: 'frage' as const } : null;
}

function duellLesen(
	{ vergleichsShotId, urteil, folge, zaehlt, zaehltGrund, quelle }: Duell,
	{ ertrag, ...neuer }: Shot
) {
	const alter = shot(vergleichsShotId);
	if (!alter) throw new Error(`Dem Duell zu ${neuer.id} fehlt sein Vergleichs-Shot`);
	const fragtNachZiel =
		urteil === 'besser' && zaehltGrund === 'menge-verfehlt' && folge !== 'neues-ziel';
	const zielfrage =
		fragtNachZiel && ertrag !== null
			? { menge: ertrag, ziel: rezeptVon({ ertrag, ...neuer }).ertrag }
			: null;
	const urteilVonClaude = urteil !== null && quelle === 'claude';
	return { alter: getrunkenLesen(alter), urteil, urteilVonClaude, folge, zaehlt, zielfrage };
}

function getrunkenLesen(getrunkener: Shot) {
	const { zeitpunkt, ertrag, laufzeit, sekundenDisplay, mahlgrad } = getrunkener;
	const werte = werteVon({ ...rezeptVon(getrunkener), mahlgrad });
	return { zeitpunkt, ertrag, laufzeit, sekundenDisplay, werte };
}

function werteVon({
	dosis,
	verhaeltnis,
	ertrag,
	temperatur,
	druckverlauf,
	mahlgrad
}: Einstellungen & { ertrag: number; mahlgrad: number | null }) {
	return { dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad };
}

function nochmalLesen(shotId: string, jetzt: Date): Karte | null {
	const angebot = nochmalAngebot(shotId, jetzt);
	return angebot && { art: 'nochmal', ...angebot };
}

function karteLesen(
	{ id, ...wahl }: Shot & Rezeptwahl,
	{ tipp, mengenhinweis, alsNaechstes, beste }: Rezept,
	naechsteId: number | null,
	jetzt: Date
): Karte {
	switch (tipp?.art) {
		case 'tipp':
			return { art: 'tipp', tipp, istVormerkbar: istVormerkbar(tipp, wahl, jetzt) };
		case 'steht': {
			const { grund, weiter } = tipp;
			if (!weiter) return { art: 'steht', grund, weiter };
			const { kennung } = weiter;
			const angebot = { kennung, istVormerkbar: istVormerkbar(weiter, wahl, jetzt) };
			return { art: 'steht', grund, weiter: angebot };
		}
		case 'regler-fehlen':
			return { art: 'regler-fehlen', istDieser: tipp.shotId === id };
		case 'duell-offen':
		case undefined:
			break;
		default:
			return tipp satisfies never;
	}
	if (mengenhinweis) {
		const { menge, grund } = mengenhinweis;
		return { art: 'menge', menge, grund };
	}
	const wiederholtDieBeste =
		alsNaechstes?.grund === 'nochmal' && alsNaechstes.rezeptversionId === beste.id;
	const kommtDran = alsNaechstes?.rezeptversionId === naechsteId;
	if (!alsNaechstes || !kommtDran || wiederholtDieBeste) return { art: 'gemerkt' };
	return { art: 'als-naechstes', grund: alsNaechstes.grund };
}
