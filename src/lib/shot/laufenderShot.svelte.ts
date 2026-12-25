import { createContext, untrack } from 'svelte';
import { nachtragsweg } from '#lib/nachtragsweg.svelte.ts';
import type { Shotangaben } from '#lib/server/theke/index.ts';
import { profilpruefung, shotAbbrechen, shotBegonnen, shotFertig } from '#lib/theke.remote.ts';
import { erkennen, type Messpunkt } from '#lib/waage/erkennung.ts';
import { shotMerken, shotVergessen, type GemerkterShot } from './gemerkterShot.ts';
import { kurveZuschneiden } from './kurve.ts';
import type { Nichtgrund } from './nichtgrund.ts';
import { shotVerfolgen, type FertigerShot, type Shotstand } from './shotstand.ts';

export type LaufenderShot = ReturnType<typeof laufenderShotErzeugen>;
export type Werte = { ertrag: number; laufzeit: number; werteVon: 'waage' | 'hand' };
export type Bildschirm =
	| { status: 'zu' }
	| { status: 'laeuft'; angaben: Shotangaben; stand: Shotstand }
	| { status: 'zuWenig'; angaben: Shotangaben; stand: Shotstand; schliesstUm: number }
	| { status: 'fertig'; angaben: Shotangaben; stand: Shotstand; schliesstUm: number; werte: Werte }
	| { status: 'speichert' | 'gescheitert'; angaben: Shotangaben; stand: Shotstand; werte: Werte }
	| { status: 'zaehltNicht'; angaben: Shotangaben; grund: Nichtgrund };

type Verfolgter = {
	shotId: string;
	tropfenUm: number;
	stand: Shotstand;
	antwort: { art: 'keine' | 'zaehlt-nicht' } | { art: 'zaehlt'; angaben: Shotangaben };
	takt?: ReturnType<typeof setInterval>;
};

const ZIELMENGE = 36;
const FENSTER_MS = 60_000;
const FENSTER_HOECHSTENS_MS = 75_000;
const NOCHMAL_MS = 2000;
const MELDEN_MS = 30_000;
const STUMM_MS = 2000;
const AUFGEBEN_MS = 2 * 60_000;
const OFFEN_MS = 10_000;

export const [laufenderShotHolen, laufenderShotSetzen] = createContext<LaufenderShot>();

export function laufenderShotErzeugen(vorDemSchliessen: () => Promise<void>) {
	let bildschirm = $state.raw<Bildschirm>({ status: 'zu' });
	let verfolgter = $state.raw<Verfolgter>();
	let punkte = $state.raw<readonly Messpunkt[]>([]);
	let gespeicherter = $state.raw<Werte>();
	let fensterAb = -Infinity;
	let gelesenBis = -Infinity;
	let erledigtBis = -Infinity;
	let letzterMesswertUm = 0;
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

	function kurveLesen(kurve: readonly Messpunkt[]): void {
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
		const ereignisse = erkennen(punkte, zielmenge);
		const neue = ereignisse.filter(({ um }) => um > erledigtBis);
		if (verfolgter) standNehmen(verfolgter, shotVerfolgen(neue));
		const letztes = neue.at(-1);
		const stand = letztes?.art === 'laeuft' ? shotVerfolgen([letztes]) : undefined;
		if (!verfolgter && stand && hatAnfang(stand)) beginnen(stand);
	}

	function hatAnfang({ beginn }: Shotstand): boolean {
		const [erster] = punkte[0] ?? [];
		return erster !== undefined && erster <= beginn;
	}

	function beginnen(stand: Shotstand): void {
		const neuer: Verfolgter = {
			shotId: crypto.randomUUID(),
			tropfenUm: Date.now() - (gelesenBis - stand.beginn),
			stand,
			antwort: { art: 'keine' }
		};
		erledigtBis = stand.um - 1;
		neuer.takt = setInterval(() => laeuftNochMelden(neuer), MELDEN_MS);
		verfolgter = neuer;
		void anmelden(neuer);
	}

	async function anmelden(shot: Verfolgter): Promise<void> {
		while (verfolgter === shot) {
			try {
				const antwort = await shotBegonnen(meldung(shot));
				if (verfolgter !== shot) return;
				if (antwort.ergebnis !== 'laeuft') {
					shot.antwort = { art: 'zaehlt-nicht' };
					return;
				}
				const { angaben } = antwort;
				shot.antwort = { art: 'zaehlt', angaben };
				bildschirm = { status: 'laeuft', angaben, stand: shot.stand };
				return await pruefungAbwarten(shot, angaben);
			} catch {
				await new Promise((weiter) => setTimeout(weiter, NOCHMAL_MS));
			}
		}
	}

	async function pruefungAbwarten(shot: Verfolgter, angaben: Shotangaben): Promise<void> {
		const pruefung = await profilpruefung({ shotId: shot.shotId }).catch(() => undefined);
		const wartetAufAntwort = bildschirm.status === 'speichert';
		if (verfolgter !== shot || wartetAufAntwort || pruefung?.ergebnis !== 'fremd') return;
		clearTimeout(wecker);
		shot.antwort = { art: 'zaehlt-nicht' };
		bildschirm = { status: 'zaehltNicht', angaben, grund: pruefung };
		if (shot.stand.art !== 'laeuft') abbrechen(shot);
	}

	function laeuftNochMelden(shot: Verfolgter): void {
		const stummSeit = performance.now() - letzterMesswertUm;
		if (shot.antwort.art !== 'zaehlt' && stummSeit >= AUFGEBEN_MS) return abbrechen(shot);
		const meldetSich = stummSeit < STUMM_MS || bildschirm.status === 'fertig';
		if (shot.antwort.art === 'keine' || wirdGespeichert() || !meldetSich) return;
		void shotBegonnen(meldung(shot)).catch(() => undefined);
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
				bildschirm = { status: 'laeuft', angaben, stand };
				return;
			case 'zuWenig':
				bildschirm = { status: 'zuWenig', angaben, stand, schliesstUm: Date.now() + OFFEN_MS };
				return weckerStellen();
			case 'fertig':
				return tafelZeigen(angaben, stand);
			case 'keinShot':
				return verschwinden(shot);
			default:
				return stand satisfies never;
		}
	}

	function tafelZeigen(angaben: Shotangaben, stand: FertigerShot): void {
		const { ertrag, laufzeit } = stand;
		const werte: Werte = { ertrag, laufzeit, werteVon: 'waage' };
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
		if (bildschirm.status === 'fertig') void speichern();
		else if (verfolgter) verschwinden(verfolgter);
	}

	async function speichern(): Promise<void> {
		if (!verfolgter || !('werte' in bildschirm) || bildschirm.status === 'speichert') return;
		clearTimeout(wecker);
		const { angaben, stand, werte } = bildschirm;
		const { bestellungId, rezeptversionId, packungId, mahlgrad, dosis } = angaben;
		bildschirm = { status: 'speichert', angaben, stand, werte };
		const ende = await shotFertig({
			...meldung(verfolgter),
			bestellungId,
			rezeptversionId,
			packungId,
			mahlgrad,
			dosis,
			...werte,
			kurve: kurveZuschneiden(punkte, stand.beginn)
		}).catch(() => undefined);
		switch (ende?.ergebnis) {
			case undefined:
				bildschirm = { status: 'gescheitert', angaben, stand, werte };
				return;
			case 'fremd':
			case 'verworfen':
				erledigen();
				bildschirm = { status: 'zaehltNicht', angaben, grund: ende };
				return;
			case 'gespeichert':
			case 'schon-da':
				await vorDemSchliessen();
				gespeicherter = werte;
				erledigen();
				bildschirm = { status: 'zu' };
				return;
			default:
				ende satisfies never;
		}
	}

	function aendern(wert: 'ertrag' | 'laufzeit', richtung: 1 | -1): void {
		if (bildschirm.status !== 'fertig') return;
		const bisher = bildschirm.werte[wert];
		const naechster = richtung === 1 ? Math.floor(bisher) + 1 : Math.max(1, Math.ceil(bisher) - 1);
		const werte: Werte = { ...bildschirm.werte, [wert]: naechster, werteVon: 'hand' };
		bildschirm = { ...bildschirm, werte, schliesstUm: Date.now() + OFFEN_MS };
		weckerStellen();
	}

	function verschwinden(shot: Verfolgter): void {
		clearTimeout(wecker);
		if (shot.antwort.art === 'zaehlt') bildschirm = { status: 'zu' };
		abbrechen(shot);
	}

	function abbrechen({ shotId }: Verfolgter): void {
		erledigen();
		void shotAbbrechen({ shotId }).catch(() => undefined);
	}

	function erledigen(): void {
		clearInterval(verfolgter?.takt);
		verfolgter = undefined;
		erledigtBis = gelesenBis;
	}

	function wirdGespeichert(): boolean {
		return bildschirm.status === 'speichert' || bildschirm.status === 'gescheitert';
	}

	function meldung({ shotId, tropfenUm }: Verfolgter) {
		return { shotId, tropfenVor: Math.max(0, Date.now() - tropfenUm) };
	}

	return {
		get bildschirm() {
			return bildschirm;
		},
		get punkte() {
			return punkte;
		},
		get gespeicherter() {
			return gespeicherter;
		},
		get beschaeftigt() {
			return verfolgter !== undefined || bildschirm.status !== 'zu';
		},
		kurveLesen,
		aendern,
		speichern,
		fristPruefen,
		ohneSpeichernWeiter() {
			if (verfolgter) verschwinden(verfolgter);
		},
		ohneWaageWeiter() {
			const gezeigter = gezeigterShot();
			if (!verfolgter || !gezeigter) return;
			verschwinden(verfolgter);
			nachtragsweg.ohneWaage(gezeigter);
		},
		allesKlar() {
			bildschirm = { status: 'zu' };
		},
		meldungGesehen() {
			gespeicherter = undefined;
		}
	};
}
