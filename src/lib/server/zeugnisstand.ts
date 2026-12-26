import { karte } from './bohnenkatalog';
import { datenbank } from './datenbank';
import {
	geschmackskarte,
	gueltigeShots,
	kaufurteile,
	spaeter,
	traumbohnen,
	zeugnisseVon,
	zeugnisSpeichern
} from './geschmack';
import { duell, rezept, ueberblick, type Getraenk } from './rezeptbuch';
import { lesezeit } from './verlaufsstand';

export type Zeugnisstand = NonNullable<ReturnType<typeof zeugnisstand>>;
export type Zeugnisperson = Zeugnisstand['personen'][number];
export type Zeugnisseite = NonNullable<ReturnType<typeof zeugnisseite>>;
export type Erinnerung = ReturnType<typeof erinnern>;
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
	const gelesene = zeugnisseVon(packungId);
	const bohne = gelesene && karte(gelesene.bohneId);
	if (!bohne) return null;
	const personen = ueberblick(jetzt).flatMap(({ kuerzel, name, figur }) => {
		const zeugnis = gelesene.personen.find((eines) => eines.kuerzel === kuerzel);
		if (!figur || !zeugnis) return [];
		const fruehere = geschmackskarte({ kuerzel, ohnePackungId: packungId });
		const erinnerung = erinnern({ kuerzel, packungId, bohneId: bohne.id }, jetzt);
		const istTraumbohne = traumbohnen({ kuerzel }).includes(bohne.id);
		return { ...zeugnis, name, figur, fruehere, erinnerung, istTraumbohne };
	});
	if (personen.length === 0) return null;
	const istLeer = gelesene.leerAm !== null;
	return { packungId, istLeer, bohne, personen, gelesenUm: lesezeit() };
}

export function kaufzeilen(bohneId?: number) {
	const mitFigur = ueberblick().flatMap(({ kuerzel, name, figur }) =>
		figur ? { kuerzel, name, figur } : []
	);
	return new Map(
		kaufurteile(bohneId).map(({ bohneId, personen }) => [
			bohneId,
			mitFigur.flatMap((person) => {
				const beurteilung = personen.find(({ kuerzel }) => kuerzel === person.kuerzel);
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
		zeugnisSpeichern({ kuerzel: einer, packungId, quelle: 'app', jetzt })
	);
	return ergebnisse.includes('geschlossen') ? 'geschlossen' : 'gespeichert';
}

export function alleSpaeter(
	{ packungId, kuerzel, weissNichtMehr }: Gemeinsame & { weissNichtMehr: boolean },
	jetzt: Date
): ReturnType<typeof spaeter> {
	const ergebnisse = zusammen(kuerzel, (einer) =>
		spaeter({ kuerzel: einer, packungId, weissNichtMehr, jetzt })
	);
	if (ergebnisse.includes('fragt-nochmal')) return 'fragt-nochmal';
	return ergebnisse.includes('beendet') ? 'beendet' : 'geschlossen';
}

function zusammen<Ergebnis>(
	kuerzel: string[],
	ausfuehren: (einer: string) => Ergebnis
): Ergebnis[] {
	return datenbank()
		.transaction(() => kuerzel.map(ausfuehren))
		.immediate();
}

function rundeBilden(
	{ istLeer, personen }: Zeugnisstand,
	kuerzel: string | null
): { runde: string[]; ansicht: Ansicht } {
	const angefragte = personen.find((person) => person.kuerzel === kuerzel);
	if (!istLeer && angefragte?.istVollstaendig) return { runde: [], ansicht: 'nachsehen' };
	const gefragte = personen.filter(({ wirdGefragt }) => wirdGefragt || !istLeer);
	const unvollstaendige = gefragte.filter((person) => !person.istVollstaendig);
	const vollstaendige = gefragte.filter((person) => person.istVollstaendig && istLeer);
	const oeffnet = (runde: Zeugnisperson[]) =>
		runde.some((person) => !istLeer || kuerzel === null || person.kuerzel === kuerzel);
	const alsRunde = (runde: Zeugnisperson[]) => runde.map((person) => person.kuerzel);
	if (oeffnet(unvollstaendige)) return { runde: alsRunde(unvollstaendige), ansicht: 'schritte' };
	if (oeffnet(vollstaendige)) return { runde: alsRunde(vollstaendige), ansicht: 'bleibts-dabei' };
	return { runde: [], ansicht: 'nachsehen' };
}

function erinnern(
	{ bohneId, ...wahl }: { kuerzel: string; packungId: number; bohneId: number },
	jetzt: Date
) {
	const shots = gueltigeShots(wahl);
	const geurteilte = shots.filter(({ id }) => {
		const urteil = duell(id, jetzt)?.urteil ?? 'weiss-nicht-mehr';
		return urteil !== 'weiss-nicht-mehr';
	});
	const getraenk = meistgetrunkenes(shots.map((shot) => shot.getraenk));
	const beste = getraenk && rezept({ kuerzel: wahl.kuerzel, bohneId, getraenk }, jetzt)?.beste;
	const zuletzt = shots.find((shot) => (shot.staerke ?? shot.geschmack) !== null) ?? shots[0];
	return {
		shots: shots.length,
		duelle: geurteilte.length,
		bestes: beste ? { getraenk, ertrag: beste.ertrag, temperatur: beste.temperatur } : null,
		zuletzt: zuletzt
			? {
					getraenk: zuletzt.getraenk,
					staerke: zuletzt.staerke,
					geschmack: zuletzt.geschmack,
					zeitpunkt: zuletzt.zeitpunkt
				}
			: null
	};
}

function meistgetrunkenes(juengsteZuerst: Getraenk[]): Getraenk | undefined {
	const anzahl = (getraenk: Getraenk) =>
		juengsteZuerst.filter((eines) => eines === getraenk).length;
	return juengsteZuerst.toSorted((a, b) => anzahl(b) - anzahl(a))[0];
}
