import { istErlaubterWert } from '#lib/shotwerte.ts';
import { bean, beansFromClaude } from './beanCatalog';
import { reviewsFromClaude } from './taste';
import {
	duell,
	herausgenommene,
	rezeptversion,
	shot,
	shothinweis,
	verlauf,
	vonClaude,
	wirdAngeboten,
	type Eintrag,
	type Shot,
	type Verlaufsfilter
} from './rezeptbuch';

export type Verlaufsstand = ReturnType<typeof verlaufsstand>;
export type Kurzeintrag = ReturnType<typeof verkuerzen>;
export type Claudeeintrag = Exclude<ReturnType<typeof claudesEintraege>[number], Kurzeintrag>;
export type Shotdetails = NonNullable<ReturnType<typeof shotdetails>>;

export function verlaufsstand(
	{ hoechstens, von, ...genannter }: Verlaufsfilter & { hoechstens: number; von?: 'claude' },
	jetzt: Date
) {
	const filter = von ? { bohneId: genannter.bohneId, quelle: von } : genannter;
	const auswahl = { ...filter, hoechstens: hoechstens + 1 };
	const nameVon = bohnennamenMerken();
	const gelesene = von
		? claudesEintraege(auswahl, nameVon, jetzt)
		: verlauf(auswahl).map((eintrag) => verkuerzen(eintrag, nameVon));
	return {
		eintraege: gelesene.slice(0, hoechstens),
		hatAeltere: gelesene.length > hoechstens,
		herausgenommene: herausgenommene(filter).map((eintrag) => verkuerzen(eintrag, nameVon)),
		jetzt,
		gelesenUm: lesezeit()
	};
}

function bohnennamenMerken(): (id: number) => string {
	const gemerkte = new Map<number, string>();
	return (id) => {
		const name = gemerkte.get(id) ?? bohnenname(id);
		gemerkte.set(id, name);
		return name;
	};
}

function verkuerzen(
	{ bohneId, quelle, ...eintrag }: Eintrag,
	nameVon: ReturnType<typeof bohnennamenMerken>
) {
	const { id, kuerzel, gezogenAls, zeitpunkt, ertrag, laufzeit, sekundenDisplay } = eintrag;
	const { verunglueckt, auffaellig } = eintrag;
	const messwerte = { ertrag, laufzeit, sekundenDisplay };
	return {
		art: 'shot' as const,
		id,
		kuerzel,
		gezogenAls,
		zeitpunkt,
		...messwerte,
		verunglueckt,
		auffaellig,
		vonClaude: quelle === 'claude',
		bohne: nameVon(bohneId)
	};
}

function claudesEintraege(
	auswahl: { bohneId?: number; hoechstens: number },
	nameVon: ReturnType<typeof bohnennamenMerken>,
	jetzt: Date
) {
	const { shots, rezeptversionen, duelle, mahlgrade, vorschlaege } = vonClaude(auswahl, jetzt);
	const filter = { beanId: auswahl.bohneId, limit: auswahl.hoechstens };
	const mitBohne = <Gelesenes extends { bohneId: number }>(gelesenes: Gelesenes) => ({
		...gelesenes,
		bohne: nameVon(gelesenes.bohneId)
	});
	return [
		...shots.map((eintrag) => verkuerzen(eintrag, nameVon)),
		...rezeptversionen.map(({ angelegtAm, vorgaengerId, ...version }) => ({
			art: 'rezeptversion' as const,
			...mitBohne(mitGezeigtemMahlgrad(version)),
			vorgaenger: vorgaengerId === null ? null : vorgaengerLesen(vorgaengerId),
			zeitpunkt: angelegtAm
		})),
		...duelle.flatMap(
			({ shotId, kuerzel, bohneId, gezogenAls, urteil, beantwortetAm, ...duell }) => {
				const { rezeptversionId } = duell;
				if (urteil === null || beantwortetAm === null) return [];
				return {
					art: 'duell' as const,
					id: shotId,
					...mitBohne({ kuerzel, bohneId, gezogenAls, urteil, rezeptversionId }),
					nummer: versionVerlangen(rezeptversionId).nummer,
					zeitpunkt: beantwortetAm
				};
			}
		),
		...mahlgrade.map(({ geaendertAm, von, auf, ...aenderung }) => ({
			art: 'mahlgrad' as const,
			...mitBohne(aenderung),
			striche: von === null ? null : auf - von,
			zeitpunkt: geaendertAm
		})),
		...vorschlaege.map(({ angelegtAm, ...vorschlag }) => ({
			art: 'vorschlag' as const,
			...mitBohne(vorschlag),
			zeitpunkt: angelegtAm
		})),
		...reviewsFromClaude(filter).map(
			({ beanId: bohneId, initial: kuerzel, changedAt: geaendertAm, ...zeugnis }) => ({
				art: 'zeugnis' as const,
				id: `${kuerzel}-${zeugnis.bagId}`,
				...mitBohne({ bohneId, kuerzel, ...zeugnis }),
				zeitpunkt: geaendertAm
			})
		),
		...beansFromClaude(filter).map(({ id, name, createdAt: angelegtAm }) => ({
			art: 'bohne' as const,
			id,
			bohneId: id,
			bohne: name,
			zeitpunkt: angelegtAm
		}))
	].sort((eines, anderes) => anderes.zeitpunkt.getTime() - eines.zeitpunkt.getTime());
}

function vorgaengerLesen(id: number) {
	const { nummer, dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad } =
		mitGezeigtemMahlgrad(versionVerlangen(id));
	return { nummer, dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad };
}

function mitGezeigtemMahlgrad<Version extends { mahlgrad: number | null }>(version: Version) {
	const { mahlgrad } = version;
	const istZeigbar = mahlgrad !== null && istErlaubterWert('mahlgrad', mahlgrad);
	return { ...version, mahlgrad: istZeigbar ? mahlgrad : null };
}

export function shotdetails(id: string, jetzt: Date) {
	const gesuchter = shot(id);
	if (!gesuchter) return null;
	const { kuerzel, gezogenAls, zeitpunkt, ertrag, laufzeit, sekundenDisplay } = gesuchter;
	const { mahlgrad, keinShot, verunglueckt, auffaellig, kurve, quelle } = gesuchter;
	const { id: rezeptversionId, nummer, ertrag: zielmenge, druckverlauf } = rezeptVon(gesuchter);
	return {
		id,
		kuerzel,
		gezogenAls,
		zeitpunkt,
		ertrag,
		laufzeit,
		sekundenDisplay,
		mahlgrad,
		keinShot,
		verunglueckt,
		auffaellig,
		vonClaude: quelle === 'claude',
		kannNochmal: shothinweis(gesuchter, jetzt)?.art === 'verunglueckt',
		kurve,
		bohne: bohnenname(gesuchter.bohneId),
		zielmenge,
		druckverlauf,
		weggefalleneVersion: wirdAngeboten(gesuchter) ? null : { rezeptversionId, nummer },
		vergleich: vergleichZu(id, jetzt),
		jetzt,
		gelesenUm: lesezeit()
	};
}

function vergleichZu(id: string, jetzt: Date) {
	const vergleichsShot = shot(duell(id, jetzt)?.vergleichsShotId ?? '');
	if (!vergleichsShot?.kurve || vergleichsShot.keinShot) return null;
	const { zeitpunkt, kurve } = vergleichsShot;
	return { zeitpunkt, kurve, zielmenge: rezeptVon(vergleichsShot).ertrag };
}

export function rezeptVon({ rezeptversionId }: Shot) {
	return versionVerlangen(rezeptversionId);
}

export function versionVerlangen(id: number) {
	const gesuchte = rezeptversion(id);
	if (!gesuchte) throw new Error(`Die Rezeptversion ${id} gibt es nicht`);
	return gesuchte;
}

export function bohnenname(id: number): string {
	const gesuchte = bean(id);
	if (!gesuchte) throw new Error(`Die Bohne ${id} gibt es nicht`);
	return gesuchte.name;
}

export function lesezeit(): number {
	return performance.timeOrigin + performance.now();
}
