import { createContext, untrack } from 'svelte';
import { nachtragsweg } from '#lib/nachtragsweg.svelte.ts';
import { notzettel } from '#lib/notzettel.svelte.ts';
import type { Shotangaben, Shotende } from '#lib/server/theke/index.ts';
import { profilpruefung, shotBegonnen } from '#lib/theke.remote.ts';
import { bliebOhneAntwort, verbindung } from '#lib/verbindung.svelte.ts';
import { verfolgen, type Lage, type Messpunkt } from '#lib/waage/erkennung.ts';
import { shotMerken, shotVergessen, type GemerkterShot } from './gemerkterShot.ts';
import { kurveZuschneiden } from './kurve.ts';
import { nachreichen, shotBeenden, shotSchicken } from './nachreichen.svelte.ts';
import type { Nichtgrund } from './nichtgrund.ts';
import { shotVerfolgen, type FertigerShot, type Shotstand } from './shotstand.ts';
import { wartende, type WartenderShot, type Werte } from './wartende.svelte.ts';
import { SCHON_EINGETRAGEN, wertetext } from './wertetext.ts';

export type LaufenderShot = ReturnType<typeof laufenderShotErzeugen>;
export type Bildschirm =
	| { status: 'zu' }
	| { status: 'laeuft'; angaben: Shotangaben; stand: Shotstand }
	| { status: 'zuWenig'; angaben: Shotangaben; stand: Shotstand; schliesstUm: number }
	| {
			status: 'fertig' | 'aufGeraet';
			angaben: Shotangaben;
			stand: Shotstand;
			schliesstUm: number;
			werte: Werte;
	  }
	| { status: 'speichert' | 'gescheitert'; angaben: Shotangaben; stand: Shotstand; werte: Werte }
	| { status: 'zaehltNicht'; angaben: Shotangaben; grund: Nichtgrund };

type Verfolgter = {
	shotId: string;
	tropfenUm: number;
	stand: Shotstand;
	antwort: { art: 'keine' | 'ungewiss' | 'zaehlt-nicht' } | { art: 'zaehlt'; angaben: Shotangaben };
	takt?: ReturnType<typeof setInterval>;
};

const ZIELMENGE = 36;
const FENSTER_MS = 60_000;
const FENSTER_HOECHSTENS_MS = 75_000;
const SELBST_ZUORDNEN_MS = 2000;
const NOCHMAL_MS = 2000;
const MELDEN_MS = 30_000;
const STUMM_MS = 2000;
const AUFGEBEN_MS = 2 * 60_000;
const OFFEN_MS = 10_000;

export const [laufenderShotHolen, laufenderShotSetzen] = createContext<LaufenderShot>();

export function laufenderShotErzeugen(
	vorDemSchliessen: (verunglueckter?: WartenderShot) => Promise<void>
) {
	let bildschirm = $state.raw<Bildschirm>({ status: 'zu' });
	let verfolgter = $state.raw<Verfolgter>();
	let punkte = $state.raw<readonly Messpunkt[]>([]);
	let lage = $state.raw<Lage>();
	let verpassteBestellung = $state<number>();
	let meldung = $state<string>();
	let fensterAb = -Infinity;
	let gelesenBis = -Infinity;
	let erledigtBis = -Infinity;
	let letzterMesswertUm = 0;
	let letztesTara: number | undefined;
	let wecker: ReturnType<typeof setTimeout> | undefined;

	const gezeigteId = $derived(bildschirm.status === 'zu' ? undefined : verfolgter?.shotId);

	$effect(gezeigtenMerken);

	function gezeigtenMerken() {
		if (gezeigteId === undefined) return;
		const gezeigter = untrack(gezeigterShot);
		if (gezeigter) shotMerken(gezeigter);
		return shotVergessen;
	}

	function gezeigterShot(): GemerkterShot | undefined {
		if (!verfolgter || bildschirm.status === 'zu') return;
		const { bestellungId, person, getraenk } = bildschirm.angaben;
		const { kuerzel, name } = person;
		return { shotId: verfolgter.shotId, bestellungId, kuerzel, name, getraenk };
	}

	function kurveLesen(kurve: readonly Messpunkt[], tariertUm?: number): void {
		const [letzter] = kurve.at(-1) ?? [];
		if (letzter === undefined || letzter < gelesenBis) {
			fensterAb = gelesenBis = erledigtBis = -Infinity;
		}
		if (letzter !== undefined) {
			gelesenBis = letzter;
			letzterMesswertUm = performance.now();
		}
		if (wirdGespeichert()) return;
		if (!verfolgter && gelesenBis - fensterAb > FENSTER_HOECHSTENS_MS) {
			fensterAb = gelesenBis - FENSTER_MS;
		}
		punkte = kurve.slice(kurve.findIndex(([ms]) => ms >= fensterAb));
		const antwort = verfolgter?.antwort;
		const zielmenge = antwort?.art === 'zaehlt' ? antwort.angaben.ertrag : ZIELMENGE;
		const verfolgt = verfolgen(punkte, zielmenge, tariertUm);
		lage = verfolgt.lage;
		if (lage?.art === 'laeuft' || tariertUm !== letztesTara) verpassteBestellung = undefined;
		letztesTara = tariertUm;
		if (lage?.verpasstAb !== undefined) verpasstMerken(lage.verpasstAb);
		const neue = verfolgt.ereignisse.filter(({ um }) => um > erledigtBis);
		if (verfolgter) standNehmen(verfolgter, shotVerfolgen(neue));
		const letztes = neue.at(-1);
		const stand = letztes?.art === 'laeuft' ? shotVerfolgen([letztes]) : undefined;
		if (!verfolgter && stand && hatAnfang(stand)) beginnen(stand);
	}

	function verpasstMerken(verpasstAb: number): void {
		const bestellte = notzettel.aufzeichenbar(Date.now() - (gelesenBis - verpasstAb));
		verpassteBestellung = bestellte?.bestellungId ?? verpassteBestellung;
	}

	function hatAnfang({ beginn }: Shotstand): boolean {
		const [erster] = punkte[0] ?? [];
		return erster !== undefined && erster <= beginn;
	}

	function beginnen(stand: Shotstand): void {
		const tropfenUm = Date.now() - (gelesenBis - stand.beginn);
		const neuer: Verfolgter = {
			shotId: crypto.randomUUID(),
			tropfenUm,
			stand,
			antwort: { art: notzettel.istUngewiss(tropfenUm) ? 'ungewiss' : 'keine' }
		};
		erledigtBis = stand.um - 1;
		neuer.takt = setInterval(() => laeuftNochMelden(neuer), MELDEN_MS);
		verfolgter = neuer;
		const vergebene = wartende.neuLesen().map(({ bestellungId }) => bestellungId);
		if (neuer.antwort.art === 'keine') void anmelden(neuer, vergebene);
		void nachreichen.alle();
	}

	async function anmelden(shot: Verfolgter, vergebene: number[]): Promise<void> {
		while (verfolgter === shot && !wirdGespeichert()) {
			const ohneServer = setTimeout(() => selbstZuordnen(shot), SELBST_ZUORDNEN_MS);
			try {
				const antwort = await verbindung.beobachten(shotBegonnen(beginnVon(shot)));
				if (verfolgter !== shot) return;
				const angaben = antwort.ergebnis === 'laeuft' ? antwort.angaben : undefined;
				if (shot.antwort.art === 'keine') {
					if (angaben && !vergebene.includes(angaben.bestellungId)) zuordnen(shot, angaben);
					else shot.antwort = { art: 'zaehlt-nicht' };
				}
				if (angaben) await pruefungAbwarten(shot);
				return;
			} catch (fehler) {
				if (bliebOhneAntwort(fehler)) selbstZuordnen(shot);
				await new Promise((weiter) => setTimeout(weiter, NOCHMAL_MS));
				if (shot.antwort.art === 'keine' && notzettel.istUngewiss(shot.tropfenUm)) {
					shot.antwort = { art: 'ungewiss' };
					return;
				}
			} finally {
				clearTimeout(ohneServer);
			}
		}
	}

	function selbstZuordnen(shot: Verfolgter): void {
		if (verfolgter !== shot || shot.antwort.art !== 'keine') return;
		const angaben = notzettel.aufzeichenbar(shot.tropfenUm);
		if (angaben) zuordnen(shot, angaben);
	}

	function zuordnen(shot: Verfolgter, angaben: Shotangaben): void {
		shot.antwort = { art: 'zaehlt', angaben };
		bildschirm = { status: 'laeuft', angaben, stand: shot.stand };
	}

	async function pruefungAbwarten(shot: Verfolgter): Promise<void> {
		const pruefung = await profilpruefung({ shotId: shot.shotId }).catch(() => undefined);
		const wartetAufAntwort = bildschirm.status === 'speichert';
		if (verfolgter !== shot || wartetAufAntwort || pruefung?.ergebnis !== 'fremd') return;
		if (shot.antwort.art !== 'zaehlt') return;
		const { angaben } = shot.antwort;
		clearTimeout(wecker);
		shot.antwort = { art: 'zaehlt-nicht' };
		bildschirm = { status: 'zaehltNicht', angaben, grund: pruefung };
		if (shot.stand.art !== 'laeuft') abbrechen(shot);
	}

	function laeuftNochMelden(shot: Verfolgter): void {
		const stummSeit = performance.now() - letzterMesswertUm;
		if (shot.antwort.art !== 'zaehlt' && stummSeit >= AUFGEBEN_MS) return abbrechen(shot);
		const meldetSich = stummSeit < STUMM_MS || bildschirm.status === 'fertig';
		const wirdAngemeldet = shot.antwort.art === 'zaehlt' || shot.antwort.art === 'zaehlt-nicht';
		if (!wirdAngemeldet || wirdGespeichert() || !meldetSich) return;
		void verbindung.beobachten(shotBegonnen(beginnVon(shot))).catch(() => undefined);
	}

	function standNehmen(shot: Verfolgter, stand: Shotstand | undefined): void {
		if (stand?.beginn !== shot.stand.beginn || !hatAnfang(stand)) return verschwinden(shot);
		if (stand.um === shot.stand.um) return;
		shot.stand = stand;
		if (shot.antwort.art !== 'zaehlt') {
			if (stand.art !== 'laeuft') abbrechen(shot);
			return;
		}
		clearTimeout(wecker);
		const { angaben } = shot.antwort;
		switch (stand.art) {
			case 'laeuft':
				wartende.vergessen(shot.shotId);
				bildschirm = { status: 'laeuft', angaben, stand };
				return;
			case 'zuWenig':
				bildschirm = { status: 'zuWenig', angaben, stand, schliesstUm: Date.now() + OFFEN_MS };
				return weckerStellen();
			case 'fertig':
				return tafelZeigen(shot, angaben, stand);
			case 'keinShot':
				return verschwinden(shot);
			default:
				return stand satisfies never;
		}
	}

	function tafelZeigen(shot: Verfolgter, angaben: Shotangaben, stand: FertigerShot): void {
		const { ertrag, laufzeit } = stand;
		const werte: Werte = { ertrag, laufzeit, werteVon: 'waage' };
		nachreichen.auslassen(shot.shotId);
		wartende.behalten(wartenderAus(shot, { angaben, stand, werte }));
		bildschirm = { status: 'fertig', angaben, stand, werte, schliesstUm: Date.now() + OFFEN_MS };
		weckerStellen();
	}

	function weckerStellen(): void {
		clearTimeout(wecker);
		if (!('schliesstUm' in bildschirm)) return;
		wecker = setTimeout(fristPruefen, bildschirm.schliesstUm - Date.now());
	}

	function fristPruefen(): void {
		if (!('schliesstUm' in bildschirm)) return;
		if (Date.now() < bildschirm.schliesstUm) return weckerStellen();
		if (bildschirm.status !== 'zuWenig') tafelSchliessen();
		else if (verfolgter) verschwinden(verfolgter);
	}

	function tafelSchliessen(): void {
		if (bildschirm.status === 'fertig') void speichern();
		else if (bildschirm.status === 'aufGeraet' && verfolgter) void zumachen(verfolgter);
	}

	async function speichern(): Promise<void> {
		if (!verfolgter || !('werte' in bildschirm)) return;
		if (bildschirm.status === 'speichert' || bildschirm.status === 'aufGeraet') return;
		clearTimeout(wecker);
		const shot = verfolgter;
		const { angaben, stand, werte } = bildschirm;
		const wartender = wartenderAus(shot, { angaben, stand, werte });
		const liegtAufGeraet = wartende.behalten(wartender);
		bildschirm = { status: 'speichert', angaben, stand, werte };
		try {
			await shotSchicken(wartender, (ende) => abschliessen(shot, wartender, ende));
		} catch {
			if (verfolgter !== shot) return;
			bildschirm = liegtAufGeraet
				? { status: 'aufGeraet', angaben, stand, werte, schliesstUm: Date.now() + OFFEN_MS }
				: { status: 'gescheitert', angaben, stand, werte };
			weckerStellen();
		}
	}

	async function abschliessen(
		shot: Verfolgter,
		wartender: WartenderShot,
		ende: Shotende
	): Promise<void> {
		if (verfolgter !== shot) return nachreichen.beantwortet(wartender, ende);
		clearTimeout(wecker);
		wartende.vergessen(shot.shotId);
		notzettel.bestellungErledigt(wartender.bestellungId);
		switch (ende.ergebnis) {
			case 'fremd':
			case 'verworfen':
				erledigen();
				if ('angaben' in bildschirm) {
					bildschirm = { status: 'zaehltNicht', angaben: bildschirm.angaben, grund: ende };
				}
				return;
			case 'gespeichert':
				if (wartender.verunglueckt) return zumachen(shot, wartender);
				meldung = `Shot gespeichert: ${wertetext(wartender)}`;
				return zumachen(shot);
			case 'schon-da':
				if (wartender.verunglueckt) return zumachen(shot, { ...wartender, shotId: ende.shotId });
				meldung = SCHON_EINGETRAGEN;
				return zumachen(shot);
			default:
				ende satisfies never;
		}
	}

	async function zumachen(shot: Verfolgter, verunglueckter?: WartenderShot): Promise<void> {
		clearTimeout(wecker);
		await vorDemSchliessen(verunglueckter);
		if (verfolgter !== shot) return;
		erledigen();
		bildschirm = { status: 'zu' };
		void nachreichen.alle();
	}

	function aendern(wert: 'ertrag' | 'laufzeit', richtung: 1 | -1): void {
		if (bildschirm.status !== 'fertig' || !verfolgter) return;
		const bisher = bildschirm.werte[wert];
		const naechster = richtung === 1 ? Math.floor(bisher) + 1 : Math.max(1, Math.ceil(bisher) - 1);
		const werte: Werte = { ...bildschirm.werte, [wert]: naechster, werteVon: 'hand' };
		wartende.behalten(wartenderAus(verfolgter, { ...bildschirm, werte }));
		bildschirm = { ...bildschirm, werte, schliesstUm: Date.now() + OFFEN_MS };
		weckerStellen();
	}

	function alsVerunglueckt(): void {
		if (bildschirm.status !== 'fertig') return;
		bildschirm = { ...bildschirm, werte: { ...bildschirm.werte, verunglueckt: true } };
		void speichern();
	}

	function verschwinden(shot: Verfolgter): void {
		clearTimeout(wecker);
		if (shot.antwort.art === 'zaehlt') bildschirm = { status: 'zu' };
		abbrechen(shot);
	}

	function abbrechen({ shotId }: Verfolgter): void {
		erledigen();
		wartende.vergessen(shotId);
		void shotBeenden(shotId);
	}

	function erledigen(): void {
		clearInterval(verfolgter?.takt);
		verfolgter = undefined;
		erledigtBis = gelesenBis;
		nachreichen.auslassen(undefined);
	}

	function wirdGespeichert(): boolean {
		return ['speichert', 'aufGeraet', 'gescheitert'].includes(bildschirm.status);
	}

	function beginnVon({ shotId, tropfenUm }: Verfolgter) {
		return { shotId, tropfenVor: Math.max(0, Date.now() - tropfenUm) };
	}

	function wartenderAus(
		{ shotId, tropfenUm }: Verfolgter,
		{ angaben, stand, werte }: { angaben: Shotangaben; stand: Shotstand; werte: Werte }
	): WartenderShot {
		const { bestellungId, rezeptversionId, packungId, mahlgrad, dosis, getraenk } = angaben;
		return {
			shotId,
			tropfenUm,
			kuerzel: angaben.person.kuerzel,
			getraenk,
			bestellungId,
			rezeptversionId,
			packungId,
			mahlgrad,
			dosis,
			...werte,
			kurve: kurveZuschneiden(punkte, stand.beginn)
		};
	}

	return {
		get bildschirm() {
			return bildschirm;
		},
		get punkte() {
			return punkte;
		},
		get lage() {
			return lage;
		},
		get verpassteBestellung() {
			return verpassteBestellung;
		},
		get meldung() {
			return meldung;
		},
		get beschaeftigt() {
			return verfolgter !== undefined || bildschirm.status !== 'zu';
		},
		kurveLesen,
		aendern,
		speichern,
		alsVerunglueckt,
		tafelSchliessen,
		fristPruefen,
		ohneSpeichernWeiter() {
			if (!verfolgter) return;
			const { stand } = verfolgter;
			verschwinden(verfolgter);
			fensterAb = erledigtBis = stand.art === 'laeuft' ? gelesenBis : stand.um;
		},
		ohneWaageWeiter() {
			const gezeigter = gezeigterShot();
			if (!verfolgter || !gezeigter) return;
			verschwinden(verfolgter);
			nachtragsweg.ohneWaage(gezeigter);
		},
		allesKlar() {
			bildschirm = { status: 'zu' };
			void nachreichen.alle();
		},
		meldungGesehen() {
			meldung = undefined;
		}
	};
}
