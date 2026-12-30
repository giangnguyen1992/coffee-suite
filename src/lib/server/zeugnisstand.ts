import { heutigesGetraenk } from '#lib/getraenke.ts';
import { card } from './beanCatalog';
import { inTransaction } from './database';
import {
	dreamBeans,
	postpone,
	rebuyVerdicts,
	reviewsFor,
	saveReview,
	tasteMap,
	validShots
} from './taste';
import { ueberblick } from './rezeptbuch';
import { lesezeit } from './verlaufsstand';

export type Zeugnisstand = NonNullable<ReturnType<typeof zeugnisstand>>;
export type Zeugnisperson = Zeugnisstand['personen'][number];
export type Zeugnisseite = NonNullable<ReturnType<typeof zeugnisseite>>;
export type Erinnerung = NonNullable<ReturnType<typeof erinnern>>;
export type Kaufzeile = ReturnType<typeof kaufzeilenVon>[number];

type Gemeinsame = { packungId: number; kuerzel: string[] };
type Ansicht = 'schritte' | 'bleibts-dabei' | 'nachsehen';

export function zeugnisseite(
	{ packungId, kuerzel }: { packungId: number; kuerzel: string | null },
	jetzt: Date
) {
	const stand = zeugnisstand(packungId, jetzt);
	return stand && { stand, angefragt: kuerzel, ...rundeBilden(stand, kuerzel) };
}

export function zeugnisstand(packungId: number, jetzt: Date) {
	const gelesene = reviewsFor(packungId);
	const bohne = gelesene && card(gelesene.beanId);
	if (!bohne) return null;
	const personen = ueberblick(jetzt).flatMap(({ kuerzel, name, figur }) => {
		const zeugnis = gelesene.persons.find((eines) => eines.initial === kuerzel);
		if (!figur || !zeugnis) return [];
		const fruehere = tasteMap({ initial: kuerzel, withoutBagId: packungId }).map((review) => ({
			bohneId: review.beanId,
			bohne: review.bean,
			stelle: review.position,
			kaufurteil: review.rebuyVerdict
		}));
		const erinnerung = erinnern({ kuerzel, packungId });
		const istTraumbohne = dreamBeans({ initial: kuerzel }).includes(bohne.id);
		return { ...zeugnis, name, figur, fruehere, erinnerung, istTraumbohne };
	});
	if (personen.length === 0) return null;
	const istLeer = gelesene.emptyAt !== null;
	return { packungId, istLeer, bohne, personen, gelesenUm: lesezeit() };
}

export function kaufzeilen(bohneId?: number) {
	const mitFigur = ueberblick().flatMap(({ kuerzel, name, figur }) =>
		figur ? { initial: kuerzel, name, figur } : []
	);
	return new Map(
		rebuyVerdicts(bohneId).map(({ beanId: bohneId, persons: personen }) => [
			bohneId,
			mitFigur.flatMap((person) => {
				const beurteilung = personen.find(({ initial }) => initial === person.initial);
				return beurteilung ? { ...beurteilung, ...person } : [];
			})
		])
	);
}

export function kaufzeilenVon(bohneId: number) {
	return kaufzeilen(bohneId).get(bohneId) ?? [];
}

export function alleBestaetigen({ packungId, kuerzel }: Gemeinsame, jetzt: Date) {
	const ergebnisse = zusammen(kuerzel, (einer) =>
		saveReview({ initial: einer, bagId: packungId, source: 'app', now: jetzt })
	);
	return ergebnisse.includes('closed') ? 'closed' : 'saved';
}

export function alleSpaeter(
	{ packungId, kuerzel, weissNichtMehr }: Gemeinsame & { weissNichtMehr: boolean },
	jetzt: Date
): ReturnType<typeof postpone> {
	const ergebnisse = zusammen(kuerzel, (einer) =>
		postpone({ initial: einer, bagId: packungId, doesNotRemember: weissNichtMehr, now: jetzt })
	);
	if (ergebnisse.includes('asks-again')) return 'asks-again';
	return ergebnisse.includes('ended') ? 'ended' : 'closed';
}

function zusammen<Ergebnis>(
	kuerzel: string[],
	ausfuehren: (einer: string) => Ergebnis
): Ergebnis[] {
	return inTransaction(() => kuerzel.map(ausfuehren));
}

function rundeBilden(
	{ istLeer, personen }: Zeugnisstand,
	kuerzel: string | null
): { runde: string[]; ansicht: Ansicht } {
	const angefragte = personen.find((person) => person.initial === kuerzel);
	if (!istLeer && angefragte?.isComplete) return { runde: [], ansicht: 'nachsehen' };
	const gefragte = personen.filter(({ isAsked: wirdGefragt }) => wirdGefragt || !istLeer);
	const unvollstaendige = gefragte.filter((person) => !person.isComplete);
	const vollstaendige = gefragte.filter((person) => person.isComplete && istLeer);
	const oeffnet = (runde: Zeugnisperson[]) =>
		runde.some((person) => !istLeer || kuerzel === null || person.initial === kuerzel);
	const alsRunde = (runde: Zeugnisperson[]) => runde.map((person) => person.initial);
	if (oeffnet(unvollstaendige)) return { runde: alsRunde(unvollstaendige), ansicht: 'schritte' };
	if (oeffnet(vollstaendige)) return { runde: alsRunde(vollstaendige), ansicht: 'bleibts-dabei' };
	return { runde: [], ansicht: 'nachsehen' };
}

function erinnern(wahl: { kuerzel: string; packungId: number }) {
	const shots = validShots({ initial: wahl.kuerzel, bagId: wahl.packungId });
	const zuletzt = shots.find((shot) => (shot.staerke ?? shot.geschmack) !== null) ?? shots[0];
	if (!zuletzt) return null;
	const { getraenk, staerke, geschmack, zeitpunkt } = zuletzt;
	return { getraenk: heutigesGetraenk(getraenk), staerke, geschmack, zeitpunkt };
}
