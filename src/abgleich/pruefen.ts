import { isDeepStrictEqual } from 'node:util';
import {
	fellowVerbinden,
	naechsteVersion,
	type Fellow,
	type Profil,
	type Sitzungsspeicher,
	type Stand,
	type Zugang
} from '../lib/server/maschine/fellow.ts';
import { FellowFehler, lehntKlarAb } from '../lib/server/maschine/fellowFehler.ts';
import { abweichendeFelder, type Sollprofil } from '../lib/server/maschine/profil.ts';
import { aufraeumen, istDa } from './aufraeumen.ts';
import { protokollFuehren } from './protokoll.ts';
import { testprofilBauen } from './testprofil.ts';
import { warten } from './warten.ts';
import { werteZeigen } from './werte.ts';

const GEDULD = 10_000;
const ABSTAND = 500;
const ZU_SPAET = 'erst nach mehr als 10 s';
const VON_FELLOW_GEFUEHRT = new Set(['synced', 'settingsVersion', 'version', 'updatedAt']);

export async function fellowPruefen({
	host,
	zugang,
	zeigen,
	abbruch
}: {
	host: string;
	zugang: Zugang;
	zeigen: (zeile: string) => void;
	abbruch: AbortSignal;
}): Promise<boolean> {
	const speicher: Sitzungsspeicher = {};
	const verbinden = (signal: AbortSignal) => fellowVerbinden({ host, zugang, speicher, signal });
	const protokoll = protokollFuehren(zeigen, abbruch);
	const { angelegt, geaendert } = testprofilBauen();
	const name = angelegt.title;
	let ausgangslage: { vorher: Stand; aktiveId: string } | undefined;
	let hatUmgeschaltet = false;
	let istUngewiss = false;

	try {
		const fellow = await protokoll.pruefen('anmelden', async (abweichung) => {
			const verbundene = await verbinden(new AbortController().signal);
			await verbundene.tokenErneuern();
			const { sitzung } = speicher;
			await verbundene.lesen();
			if (speicher.sitzung !== sitzung) abweichung('das erneuerte Token gilt nicht');
			return verbundene;
		});
		ausgangslage = await protokoll.pruefen('lesen', async (abweichung) => {
			const stand = await fellow.lesen();
			zeigen(ohneSyncedZaehlen(stand));
			return ausgangslageLesen(stand, abweichung);
		});
		const { vorher } = ausgangslage;
		const schreiben = async <Antwort>(
			senden: (settingsVersion: number) => Promise<Antwort>
		): Promise<Antwort> => senden(naechsteVersion(await fellow.lesen(), new Date()));

		await protokoll.pruefen('version', (abweichung) =>
			ablehnungErwarten(fellow.anlegen(angelegt, vorher.hoechsteVersion - 1), [], abweichung)
		);
		await protokoll.pruefen('grenzen', (abweichung) => {
			const daneben = { ...angelegt, dose: 31, ratio: 0.9 };
			const antwort = schreiben((version) => fellow.anlegen(daneben, version));
			return ablehnungErwarten(antwort, ['dose', 'ratio'], abweichung);
		});
		const id = await protokoll.pruefen('anlegen', async (abweichung) => {
			const neue = await schreiben((version) => fellow.anlegen(angelegt, version));
			const ende = performance.now() + GEDULD;
			await testprofilVerlangen(fellow, neue, vorher, ende);
			await werteAbwarten(fellow, neue, angelegt, ende, abweichung);
			return neue;
		});
		await protokoll.pruefen('aendern', async (abweichung) => {
			await schreiben((version) => fellow.aendern(id, geaendert, version));
			await werteAbwarten(fellow, id, geaendert, performance.now() + GEDULD, abweichung);
		});
		await protokoll.pruefen('umschalten', async (abweichung) => {
			await schreiben((version) => {
				hatUmgeschaltet = true;
				return fellow.umschalten(id, version);
			});
			const ende = performance.now() + GEDULD;
			const { stand, istZuSpaet } = await abwarten(fellow, ({ aktiveId }) => aktiveId === id, ende);
			if (stand.aktiveId !== id) abweichung('nach 10 s nicht zu sehen');
			else if (istZuSpaet) abweichung(ZU_SPAET);
		});
	} catch (fehler) {
		istUngewiss = fehler instanceof FellowFehler && fehler.art === 'stoerung';
	}

	if (ausgangslage) {
		const { vorher, aktiveId } = ausgangslage;
		const bloecke: string[] = [];
		await protokoll
			.aufraeumen(async (abweichung) => {
				const nachher = await aufraeumen({
					verbinden,
					speicher,
					vorher,
					aktiveId,
					name,
					hatUmgeschaltet,
					istUngewiss
				});
				for (const { text, block } of unterschiede(vorher, nachher)) {
					abweichung(text);
					bloecke.push(...block);
				}
			})
			.catch(() => {
				const bisheriges = profilFinden(vorher, aktiveId)?.title;
				zeigen(
					`Das Aufräumen ist nicht gelungen. Wähle am Display „${String(bisheriges)}“, und lösche in der Fellow-App „${name}“, falls es dort noch steht.`
				);
			});
		for (const zeile of bloecke) zeigen(zeile);
	}
	return protokoll.abschliessen();

	async function testprofilVerlangen(
		fellow: Fellow,
		id: string,
		vorher: Stand,
		ende: number
	): Promise<void> {
		if (profilFinden(vorher, id)) {
			throw new Error('Fellow nennt als neue ID die eines vorhandenen Profils');
		}
		const { stand } = await abwarten(
			fellow,
			(stand) => profilFinden(stand, id) !== undefined,
			ende
		);
		if (profilFinden(stand, id)?.title !== name) {
			throw new Error('unter der neuen ID liegt nicht das Testprofil');
		}
	}

	async function werteAbwarten(
		fellow: Fellow,
		id: string,
		soll: Sollprofil,
		ende: number,
		abweichung: (text: string) => void
	): Promise<void> {
		const abweichende = (stand: Stand) => abweichendeFelder(profilFinden(stand, id) ?? {}, soll);
		const istSynced = (stand: Stand) => profilFinden(stand, id)?.synced === true;
		const istUebertragen = (stand: Stand) => istSynced(stand) && abweichende(stand).length === 0;
		const { stand, istZuSpaet } = await abwarten(fellow, istUebertragen, ende);
		if (!istSynced(stand)) abweichung('nach 10 s nicht synced');
		if (abweichende(stand).length > 0) abweichung(`andere Werte: ${abweichende(stand).join(', ')}`);
		if (istZuSpaet && istUebertragen(stand)) abweichung(ZU_SPAET);
	}

	async function abwarten(
		fellow: Fellow,
		erfuellt: (stand: Stand) => boolean,
		ende: number
	): Promise<{ stand: Stand; istZuSpaet: boolean }> {
		for (;;) {
			abbruch.throwIfAborted();
			const stand = await fellow.lesen();
			const istZuSpaet = performance.now() > ende;
			if (erfuellt(stand) || istZuSpaet) return { stand, istZuSpaet };
			await warten(ABSTAND);
		}
	}
}

function ohneSyncedZaehlen({ profile }: Stand): string {
	const ohneSynced = profile.filter(({ synced }) => typeof synced !== 'boolean');
	return `Hinweis: ${ohneSynced.length} von ${profile.length} Profilen ohne synced`;
}

function ausgangslageLesen(vorher: Stand, abweichung: (text: string) => void) {
	const { aktiveId, geraet } = vorher;
	if (typeof geraet.settingsVersion !== 'number') abweichung('settingsVersion ist keine Zahl');
	const nichts = 'geschrieben wird nichts';
	if (geraet.isConnected !== true) throw new Error(`die Maschine ist nicht verbunden, ${nichts}`);
	if (aktiveId === null) throw new Error(`Fellow nennt kein aktives Profil, ${nichts}`);
	if (!profilFinden(vorher, aktiveId)) {
		throw new Error(`das aktive Profil steht nicht in der Liste, ${nichts}`);
	}
	return { vorher, aktiveId };
}

async function ablehnungErwarten(
	antwort: Promise<string>,
	felder: string[],
	abweichung: (text: string) => void
): Promise<void> {
	try {
		await antwort;
		abweichung('angelegt statt 400');
	} catch (fehler) {
		if (!(fehler instanceof FellowFehler)) throw fehler;
		const { status, grund } = fehler;
		if (status === undefined || !lehntKlarAb(status)) throw fehler;
		if (status !== 400) abweichung(`${status} statt 400`);
		const fehlende = felder.filter((feld) => !grund?.includes(feld));
		if (fehlende.length > 0) abweichung(`die Begründung nennt nicht: ${fehlende.join(', ')}`);
	}
}

function profilFinden({ profile }: Stand, gesuchte: string): Profil | undefined {
	return profile.find((profil) => profil.id === gesuchte && istDa(profil));
}

function unterschiede(vorher: Stand, nachher: Stand): { text: string; block: string[] }[] {
	const kopf = ({ title }: Profil) => `„${String(title)}“`;
	const beschreiben = (profil: Profil, text: string, werte: string[] = []) => ({
		text: `${kopf(profil)} ${text}`,
		block: werte.length > 0 ? [kopf(profil), ...werte] : []
	});
	const neue = nachher.profile.filter(
		(profil) => istDa(profil) && !vorher.profile.some(({ id }) => id === profil.id)
	);
	const alte = vorher.profile.flatMap((altes) => {
		const jetziges = nachher.profile.find(({ id }) => id === altes.id);
		if (!jetziges) return [beschreiben(altes, 'fehlt')];
		const davor = ohneGefuehrtes(altes);
		const danach = ohneGefuehrtes(jetziges);
		const felder = [...new Set([...Object.keys(davor), ...Object.keys(danach)])].filter(
			(feld) => !isDeepStrictEqual(davor[feld], danach[feld])
		);
		if (felder.length === 0) return [];
		const werte = felder.flatMap((feld) => werteZeigen(feld, davor[feld], danach[feld]));
		return [beschreiben(altes, `geändert: ${felder.join(', ')}`, werte)];
	});
	return [...alte, ...neue.map((profil) => beschreiben(profil, 'ist neu'))];
}

// Unter `device` vermerkt Fellow je Profil den Stand des Geräts, mit denselben Namen wie am Profil.
function ohneGefuehrtes(profil: Profil): Record<string, unknown> {
	const ohne = (werte: object) =>
		Object.fromEntries(Object.entries(werte).filter(([feld]) => !VON_FELLOW_GEFUEHRT.has(feld)));
	const { device, ...rest }: Record<string, unknown> = ohne(profil);
	const istObjekt = typeof device === 'object' && device !== null && !Array.isArray(device);
	return device === undefined ? rest : { ...rest, device: istObjekt ? ohne(device) : device };
}
