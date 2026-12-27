import type { FrischerStand } from './frischerStand.svelte.ts';
import { profiltitel } from './getraenke.ts';
import type { Getraenk } from './server/rezeptbuch/index.ts';
import type { Notzettel, Shotangaben } from './server/theke/index.ts';
import { wartende } from './shot/wartende.svelte.ts';
import { bliebOhneAntwort } from './verbindung.svelte.ts';

export type GelesenerStand = Awaited<ReturnType<typeof import('./theke.remote.ts').stand>>;
type Aenderung = { kuerzel: string; getraenk: Getraenk } & (
	| { art: 'tipp'; bohneId: number; rezeptversionId?: number }
	| { art: 'mahlgrad'; neuer: number | null }
	| { art: 'ohne-uebertragen' }
	| { art: 'rezept' }
);
type UngewisserTipp = { getraenk: Getraenk; bohneId: number; bohne?: string; nummer?: number };

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

let stand = $state.raw<GelesenerStand>();
let bereite = $state.raw<{ angaben: Shotangaben; bekanntSeit: number; bis: number }>();
let verlorene = $state.raw<Aenderung & { verlorenUm: number }>();
let unterwegs = $state(0);
let wiederGewissUm = -Infinity;

export const notzettel = {
	get stand() {
		return stand;
	},
	get aufzeichenbarBis() {
		return bereite?.bis;
	},
	merken(neuer: GelesenerStand, gelesenNach: number): void {
		if (verlorene && gelesenNach >= verlorene.verlorenUm) {
			verlorene = undefined;
			wiederGewissUm = Date.now();
		}
		if (stand && neuer.gelesenUm <= stand.gelesenUm) return;
		stand = neuer;
		bereite = bereitLegen(neuer);
	},
	istUngewiss(tropfenUm: number): boolean {
		return verlorene !== undefined || tropfenUm < wiederGewissUm;
	},
	bestellungErledigt(bestellungId: number): void {
		if (bereite?.angaben.bestellungId === bestellungId) bereite = undefined;
	},
	aufzeichenbar(tropfenUm: number): Shotangaben | undefined {
		if (!bereite || verlorene || unterwegs > 0) return;
		const { angaben, bekanntSeit, bis } = bereite;
		if (tropfenUm < bekanntSeit || tropfenUm >= bis) return;
		const hatSchonShot = wartende.alle.some(
			({ bestellungId }) => bestellungId === angaben.bestellungId
		);
		return hatSchonShot ? undefined : angaben;
	},
	async schicken<Antwort>(
		theke: FrischerStand<GelesenerStand>,
		aufrufen: () => Promise<Antwort>,
		aenderung: Aenderung
	): Promise<Antwort> {
		const abgeschicktUm = performance.now();
		const trifftDieBestellung = aenderung.art !== 'rezept';
		if (trifftDieBestellung) unterwegs++;
		try {
			const antwort = await theke.mitFrischemStand(aufrufen);
			if (theke.anfrage.current) notzettel.merken(theke.anfrage.current, abgeschicktUm);
			return antwort;
		} catch (fehler) {
			if (!trifftDieBestellung) throw fehler;
			if (bliebOhneAntwort(fehler)) verlorene = { ...aenderung, verlorenUm: performance.now() };
			else bereite = undefined;
			throw fehler;
		} finally {
			if (trifftDieBestellung) unterwegs--;
		}
	}
};

export function zettelVon({ kuerzel, profile }: Notzettel, gelesener: GelesenerStand) {
	const ihre = verlorene?.kuerzel === kuerzel ? verlorene : undefined;
	const mahlgrad = ihre?.art === 'mahlgrad' ? ihre : undefined;
	const tipp = mahlgrad ? undefined : ungewisserTipp(kuerzel, gelesener);
	const gemeintes = profile.find(({ getraenk }) => getraenk === (mahlgrad ?? tipp)?.getraenk);
	return {
		profil: gemeintes ?? profile[0],
		andereZahl: mahlgrad && vielleichtZahl(mahlgrad.neuer, gemeintes),
		andereVersion: tipp && vielleichtVersion(kuerzel, tipp, gemeintes)
	};
}

function bereitLegen({ dran }: GelesenerStand): typeof bereite {
	if (!dran?.angaben) return;
	const { angaben, freiIn } = dran;
	const jetzt = Date.now();
	const istBekannt =
		bereite?.angaben.bestellungId === angaben.bestellungId &&
		bereite.angaben.rezeptversionId === angaben.rezeptversionId;
	const bekanntSeit = istBekannt ? bereite?.bekanntSeit : undefined;
	return { angaben, bekanntSeit: bekanntSeit ?? jetzt, bis: jetzt + freiIn };
}

function ungewisserTipp(
	kuerzel: string,
	{ dran, offeneBohnen, naechsteVersionen }: GelesenerStand
): UngewisserTipp | undefined {
	if (verlorene?.art === 'tipp' && verlorene.kuerzel === kuerzel) {
		const { getraenk, bohneId, rezeptversionId } = verlorene;
		const naechste = naechsteVersionen.find(
			(eine) => eine.kuerzel === kuerzel && eine.getraenk === getraenk && eine.bohneId === bohneId
		);
		const bohne = offeneBohnen.find(({ id }) => id === bohneId)?.name;
		const gewaehlte = dran?.rezeptversionId === rezeptversionId ? dran : undefined;
		const { nummer } = (rezeptversionId === undefined ? naechste : gewaehlte) ?? {};
		return { getraenk, bohneId, bohne, nummer };
	}
	if (dran?.kuerzel !== kuerzel) return;
	const istUngewiss = ['uebertraegt', 'ungewiss'].includes(dran.uebertragung);
	if (istUngewiss || dran.schreibenIstOffen) return dran;
}

function vielleichtZahl(
	neuer: number | null,
	gemeintes: Notzettel['profile'][number] | undefined
): string | undefined {
	if (neuer === null) return 'vielleicht schon eine andere Zahl';
	return neuer === gemeintes?.mahlgrad ? undefined : `vielleicht schon ${zahlen.format(neuer)}`;
}

function vielleichtVersion(
	kuerzel: string,
	{ getraenk, bohneId, bohne, nummer }: UngewisserTipp,
	gemeintes: Notzettel['profile'][number] | undefined
): string | undefined {
	if (nummer === undefined) return 'vielleicht schon eine neue Version';
	const version = `vielleicht schon Version ${nummer}`;
	if (!gemeintes) return `${version} von „${profiltitel(kuerzel, getraenk)}“`;
	if (gemeintes.bohneId !== bohneId) return `${version} mit ${bohne}`;
	return gemeintes.nummer === nummer ? undefined : version;
}
