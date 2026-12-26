import { bohne } from './bohnenkatalog';
import {
	duell,
	herausgenommene,
	rezeptversion,
	shot,
	verlauf,
	type Eintrag,
	type Shot,
	type Verlaufsfilter
} from './rezeptbuch';
import { shothinweis } from './shothinweis';

export type Verlaufsstand = ReturnType<typeof verlaufsstand>;
export type Kurzeintrag = Verlaufsstand['eintraege'][number];
export type Shotdetails = NonNullable<ReturnType<typeof shotdetails>>;

export function verlaufsstand(
	{ hoechstens, ...filter }: Verlaufsfilter & { hoechstens: number },
	jetzt: Date
) {
	const gelesene = verlauf({ ...filter, hoechstens: hoechstens + 1 });
	const bohnennamen = new Map<number, string>();
	const verkuerzen = ({ bohneId, ...eintrag }: Eintrag) => {
		const name = bohnennamen.get(bohneId) ?? bohnenname(bohneId);
		bohnennamen.set(bohneId, name);
		const { id, kuerzel, getraenk, zeitpunkt, ertrag, laufzeit, sekundenDisplay } = eintrag;
		const { verunglueckt, auffaellig } = eintrag;
		const messwerte = { ertrag, laufzeit, sekundenDisplay };
		return {
			id,
			kuerzel,
			getraenk,
			zeitpunkt,
			...messwerte,
			verunglueckt,
			auffaellig,
			bohne: name
		};
	};
	return {
		eintraege: gelesene.slice(0, hoechstens).map(verkuerzen),
		hatAeltere: gelesene.length > hoechstens,
		herausgenommene: herausgenommene(filter).map(verkuerzen),
		jetzt,
		gelesenUm: lesezeit()
	};
}

export function shotdetails(id: string, jetzt: Date) {
	const gesuchter = shot(id);
	if (!gesuchter) return null;
	const { kuerzel, getraenk, zeitpunkt, ertrag, laufzeit, sekundenDisplay } = gesuchter;
	const { mahlgrad, keinShot, verunglueckt, auffaellig, kurve } = gesuchter;
	return {
		id,
		kuerzel,
		getraenk,
		zeitpunkt,
		ertrag,
		laufzeit,
		sekundenDisplay,
		mahlgrad,
		keinShot,
		verunglueckt,
		auffaellig,
		kannNochmal: shothinweis(gesuchter, jetzt)?.art === 'verunglueckt',
		kurve,
		bohne: bohnenname(gesuchter.bohneId),
		zielmenge: rezeptVon(gesuchter).ertrag,
		druckverlauf: rezeptVon(gesuchter).druckverlauf,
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

export function rezeptVon({ id, rezeptversionId }: Shot) {
	const getrunkene = rezeptversion(rezeptversionId);
	if (!getrunkene) throw new Error(`Dem Shot ${id} fehlt seine Rezeptversion`);
	return getrunkene;
}

export function bohnenname(id: number): string {
	const gesuchte = bohne(id);
	if (!gesuchte) throw new Error(`Die Bohne ${id} gibt es nicht`);
	return gesuchte.name;
}

export function lesezeit(): number {
	return performance.timeOrigin + performance.now();
}
