import { isDeepStrictEqual } from 'node:util';
import { offeneZeugnisse, type OffenesZeugnis } from './geschmack';
import {
	duell,
	duelle,
	reglerSetzen,
	rezept,
	rezeptversion,
	rezeptversionen,
	shot,
	shotAendern,
	verlauf,
	type Duell,
	type Eintrag,
	type Shot,
	type Shotaenderung,
	type Tipp
} from './rezeptbuch';
import { istSelbesRezept, shothinweis, shothinweise, type Shothinweis } from './shothinweis';
import type { Dran, Stand } from './theke';
import { bohnenname, lesezeit, rezeptVon } from './verlaufsstand';

type Rezeptwahl = Parameters<typeof rezept>[0];
type Rezept = NonNullable<ReturnType<typeof rezept>>;
type Version = Rezept['beste'];
type Vorgemerkte = Pick<Version, 'id' | 'nummer' | 'istBeste'>;
type Einstellungen = Pick<Rezept['beste'], 'dosis' | 'verhaeltnis' | 'temperatur' | 'druckverlauf'>;
type Angebot = Extract<Tipp, { art: 'tipp' }>;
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
		dran: stand.dran && { ...stand.dran, zumProbieren: zumProbierenLesen(stand.dran, jetzt) },
		naechsteVersionen: stand.naechsteVersionen.map((naechste) => ({
			...naechste,
			nummer: vorgemerkteVersion(naechste, jetzt)?.nummer ?? naechste.nummer
		})),
		gelesenUm: lesezeit()
	};
}

export function vorgemerkt(
	wahl: Rezeptwahl,
	jetzt: Date
): { art: 'duell'; shotId: string } | { art: 'version'; rezeptversionId: number | undefined } {
	const gewaehltAm = vonHandGewaehltAm(rezept(wahl, jetzt)?.beste);
	const offenes = duelle(wahl, jetzt).find(
		(eines) =>
			eines.zustand === 'offen' &&
			kannEtwasAendern(eines) &&
			!(gewaehltAm && gewaehltAm > eines.zeitpunkt)
	);
	if (offenes) return { art: 'duell', shotId: offenes.shotId };
	return { art: 'version', rezeptversionId: vorgemerkteVersion(wahl, jetzt)?.id };
}

export function shotAendernUndNaechstesNennen(
	eingabe: Parameters<typeof shotAendern>[0] & { jetzt: Date }
): Shotaenderung {
	const aenderung = shotAendern(eingabe);
	const genannte = aenderung.alsNaechstes?.nachher;
	const geaenderter = shot(eingabe.id);
	if (!genannte || !geaenderter) return aenderung;
	const kommtDran = vorgemerkteVersion(geaenderter, eingabe.jetzt)?.id === genannte.rezeptversionId;
	return kommtDran ? aenderung : { ...aenderung, alsNaechstes: null };
}

export function nachfrage({ kuerzel, shotId }: { kuerzel: string; shotId: string }, jetzt: Date) {
	const neuer = shot(shotId);
	const seinRezept = neuer && rezept(neuer, jetzt);
	if (!seinRezept || neuer.kuerzel !== kuerzel) return null;
	const { getraenk, bohneId, rezeptversionId, staerke, geschmack } = neuer;
	const vormerkung = vormerkungLesen(neuer, jetzt);
	const getrunkene = {
		shotId,
		kuerzel,
		getraenk,
		bohneId,
		bohne: bohnenname(bohneId),
		rezeptversionId,
		neuer: getrunkenLesen(neuer),
		kommtNochmal: vormerkung?.version?.id === rezeptversionId,
		wartendeId: vormerkung?.wartetVonHand ? (vormerkung.version?.id ?? null) : null,
		jetzt
	};
	const hinweis = shothinweis(neuer, jetzt);
	if (hinweis) return { ...getrunkene, art: 'hinweis' as const, hinweis };
	const seinDuell = duell(shotId, jetzt);
	if (!(seinDuell ? istBeantwortbar(seinDuell) : reglerErneutGespeichert(neuer, jetzt)))
		return null;

	const offene = {
		...getrunkene,
		regler: { staerke, geschmack } satisfies Record<Regler, number | null>,
		beste: { rezeptversionId: seinRezept.beste.id, ...werteVon(seinRezept.beste) },
		karte: karteLesen(neuer, seinRezept, vormerkung?.version ?? null, jetzt)
	};
	if (!seinDuell) return { ...offene, art: 'regler' as const };
	return { ...offene, art: 'duell' as const, duell: duellLesen(seinDuell, neuer) };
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
			!bestellungen.some((bestellte) => istSelbesRezept(bestellte, getrunkener))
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
}: Pick<Duell, 'shotId' | 'getraenk' | 'zeitpunkt'>) {
	return { shotId, getraenk, zeitpunkt };
}

export function kannEtwasAendern({ zaehlt, zaehltGrund }: Duell): boolean {
	return zaehlt || zaehltGrund === 'menge-verfehlt';
}

function istBeantwortbar(gesuchtes: Duell): boolean {
	const { zustand } = gesuchtes;
	return (zustand === 'offen' || zustand === 'aenderbar') && kannEtwasAendern(gesuchtes);
}

function reglerErneutGespeichert({ id: shotId, staerke, geschmack }: Shot, jetzt: Date): boolean {
	return reglerSetzen({ shotId, staerke, geschmack, jetzt }) === 'gespeichert';
}

export function vorgemerkteVersion(wahl: Rezeptwahl, jetzt: Date): Vorgemerkte | null {
	return vormerkungLesen(wahl, jetzt)?.version ?? null;
}

function vormerkungLesen(
	wahl: Rezeptwahl,
	jetzt: Date
): { version: Vorgemerkte | null; wartetVonHand: boolean } | null {
	const seinRezept = rezept(wahl, jetzt);
	if (!seinRezept) return null;
	const { beste, alsNaechstes, vergleichsShot } = seinRezept;
	const gewaehltAm = vonHandGewaehltAm(beste);
	const [juengste] = rezeptversionen(wahl);
	let gelesene: Eintrag[] | undefined;
	const shotsVon = ({ id }: Version) =>
		(gelesene ??= verlauf({ kuerzel: wahl.kuerzel })).filter(
			({ rezeptversionId }) => rezeptversionId === id
		);
	const neue =
		juengste && !juengste.istBeste && !(gewaehltAm && gewaehltAm >= juengste.angelegtAm)
			? juengste
			: null;
	if (neue && istVonHand(neue) && shotsVon(neue).length === 0) {
		const besteGetrunken = shotsVon(beste).some(
			({ zeitpunkt, verunglueckt, nurVerlauf }) =>
				zeitpunkt >= neue.angelegtAm && !verunglueckt && !nurVerlauf
		);
		if (!besteGetrunken) return { version: neue, wartetVonHand: true };
	}
	if (alsNaechstes) {
		const genannte = rezeptversion(alsNaechstes.rezeptversionId);
		const wartetSeitDerWahl =
			genannte &&
			gewaehltAm &&
			!genannte.istBeste &&
			!shotsVon(genannte).some(({ zeitpunkt }) => zeitpunkt >= gewaehltAm);
		return { version: wartetSeitDerWahl ? beste : genannte, wartetVonHand: false };
	}
	const wartet =
		neue?.herkunft === 'tipp' &&
		neue.vorgaengerId === beste.id &&
		!(vergleichsShot && vergleichsShot.zeitpunkt >= neue.angelegtAm) &&
		!duelle(wahl, jetzt).some(({ rezeptversionId }) => rezeptversionId === neue.id);
	return { version: wartet ? neue : beste, wartetVonHand: false };
}

function vonHandGewaehltAm(beste: Rezept['beste'] | undefined): Date | null {
	return beste?.zurBesten?.grund === 'von-hand' ? beste.zurBesten.gewechseltAm : null;
}

function istVonHand({ herkunft }: Version): boolean {
	return herkunft === 'von-hand' || herkunft === 'von-hand-claude';
}

export function istVormerkbar(tipp: Angebot, wahl: Rezeptwahl, jetzt: Date): boolean {
	if (tipp.von === 'claude') return false;
	const gleiche = rezeptversionen(wahl).find((eine) => sindGleich(eine, tipp));
	return !gleiche || gleiche.id === vorgemerkteVersion(wahl, jetzt)?.id;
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
	return { besteId: beste.id, beste: werteVon(beste), neue: werteVon(liegende) };
}

function duellLesen(
	{ vergleichsShotId, urteil, folge, zaehlt, zaehltGrund }: Duell,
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
	return { alter: getrunkenLesen(alter), urteil, folge, zaehlt, zielfrage };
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

function karteLesen(
	{ id, ...wahl }: Shot,
	{ tipp, mengenhinweis, alsNaechstes, beste }: Rezept,
	vorgemerkte: Vorgemerkte | null,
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
	const kommtDran = alsNaechstes?.rezeptversionId === vorgemerkte?.id;
	if (!alsNaechstes || !kommtDran || wiederholtDieBeste) return { art: 'gemerkt' };
	return { art: 'als-naechstes', grund: alsNaechstes.grund };
}
