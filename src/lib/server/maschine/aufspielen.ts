import { CUSTOM_FOLDER } from 'fellow-es1';
import { bereichPruefen, grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { fellowAdresseLesen } from '../umgebung';
import { naechsteVersion, type Fellow, type Profil, type Schreibwache, type Stand } from './fellow';
import {
	antippenMerken,
	fellowIdLesen,
	fellowIdMerken,
	gemerkteIdsLesen,
	personIdLesen,
	profilVergessen,
	rezeptversionMerken
} from './gemerkt';
import { FellowFehler } from './fellowFehler';
import { mitFellow, type Fellowproblem } from './mitFellow';
import { nachgeholteMerken } from './nachholen';
import { nachwirkungBeginnen, wirktNach } from './nachwirkung';
import {
	istSchreibenOffen,
	schreibenAbgelehnt,
	schreibenAngenommen,
	schreibenBeginnt
} from './offeneSchreiben';
import { entspricht, sollprofil, type Aufspieleingabe, type Sollprofil } from './profil';

export type Aufspielergebnis =
	| { ergebnis: 'aktiv'; name: string }
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] }
	| { ergebnis: 'keine-fellow' }
	| { ergebnis: 'shot-laeuft' }
	| Fellowproblem;

const ABSTAND = 500;
const HOECHSTENS_EIGENE = 8;

let letzterAufruf: Promise<unknown> = Promise.resolve();

type Eingabe = Aufspieleingabe & { laeuftShot: () => boolean };

export async function aufspielen(eingabe: Eingabe): Promise<Aufspielergebnis> {
	const soll = sollprofil(eingabe);
	const verstoesse = [
		...grenzenPruefen(eingabe.rezeptversion),
		bereichPruefen('titel', soll.title.length, 1, 50),
		bereichPruefen('notizen', soll.notes.length, 1, 5000)
	].filter((verstoss) => verstoss !== null);
	if (verstoesse.length > 0) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse };

	const personId = personIdLesen(eingabe.kuerzel);
	const host = fellowAdresseLesen();
	if (host === null) return { ergebnis: 'keine-fellow' };

	return nacheinander(() => anDerReihe({ ...eingabe, personId, host, soll }));
}

function nacheinander<Ergebnis>(arbeit: () => Promise<Ergebnis>): Promise<Ergebnis> {
	const dieser = letzterAufruf.then(arbeit);
	letzterAufruf = dieser.catch(() => undefined);
	return dieser;
}

type Auftrag = Eingabe & { personId: number; host: string; soll: Sollprofil };

async function anDerReihe(auftrag: Auftrag): Promise<Aufspielergebnis> {
	const { host, laeuftShot } = auftrag;
	if (laeuftShot()) return { ergebnis: 'shot-laeuft' };
	const immerUmschalten = wirktNach(host);
	const wache = wacheAufstellen(laeuftShot);
	let istBestaetigt = false;
	antippenMerken(auftrag, auftrag.jetzt);
	try {
		const ergebnis = await mitFellow(
			host,
			(fellow) => uebertragen(fellow, auftrag, immerUmschalten, wache),
			wache
		);
		istBestaetigt = ergebnis.ergebnis === 'aktiv';
		return !istBestaetigt && laeuftShot() ? { ergebnis: 'shot-laeuft' } : ergebnis;
	} finally {
		if (wache.hatVielleichtGeschrieben() && !istBestaetigt) nachwirkungBeginnen(host);
	}
}

type Wache = ReturnType<typeof wacheAufstellen>;

function wacheAufstellen(laeuftShot: () => boolean) {
	let nichtAbgelehnte = 0;
	return {
		vorher() {
			if (laeuftShot()) throw new FellowFehler('stoerung', 'Es läuft ein Shot');
			nichtAbgelehnte += 1;
		},
		abgelehnt() {
			nichtAbgelehnte -= 1;
		},
		hatVielleichtGeschrieben: () => nichtAbgelehnte > 0
	} satisfies Schreibwache & { hatVielleichtGeschrieben: () => boolean };
}

async function uebertragen(
	fellow: Fellow,
	{ personId, getraenk, rezeptversion, jetzt, host, soll }: Auftrag,
	immerUmschalten: boolean,
	wache: Wache
): Promise<Aufspielergebnis> {
	const platz = { personId, getraenk };
	const schreiben = { rezeptversionId: rezeptversion.id, soll };
	let stand = await fellow.lesen();
	nachgeholteMerken(stand);
	const gemerkte = fellowIdLesen(platz);
	const bisheriges = profilFinden(stand, gemerkte);
	let id = gemerkte;
	if (id === null || !bisheriges) {
		if (id !== null) profilVergessen(id);
		stand = await verdraengen(fellow, stand, jetzt);
		id = await fellow.anlegen(soll, naechsteVersion(stand, jetzt));
		fellowIdMerken(platz, id, jetzt);
		schreibenAngenommen(id, schreiben);
		stand = await fellow.lesen();
	} else if (!entspricht(bisheriges, soll) || istOffenOhneSynced(bisheriges)) {
		schreibenBeginnt(id, schreiben);
		try {
			await fellow.aendern(id, soll, naechsteVersion(stand, jetzt));
			schreibenAngenommen(id, schreiben);
		} catch (fehler) {
			if (!wache.hatVielleichtGeschrieben()) schreibenAbgelehnt(id, schreiben);
			throw fehler;
		}
		stand = await fellow.lesen();
	}

	const istUebertragen = (stand: Stand) => {
		const eigenes = profilFinden(stand, id);
		if (!eigenes || !entspricht(eigenes, soll)) return false;
		return eigenes.synced !== false && !istOffenOhneSynced(eigenes);
	};
	stand = await abwarten(fellow, stand, istUebertragen);
	rezeptversionMerken(id, rezeptversion.id);

	if (immerUmschalten || stand.aktiveId !== id) {
		if (immerUmschalten) nachwirkungBeginnen(host);
		await fellow.umschalten(id, naechsteVersion(stand, jetzt));
		const istAktiv = (stand: Stand) => stand.aktiveId === id && istUebertragen(stand);
		await abwarten(fellow, await fellow.lesen(), istAktiv);
	}
	return { ergebnis: 'aktiv', name: soll.title };
}

async function verdraengen(fellow: Fellow, stand: Stand, jetzt: Date): Promise<Stand> {
	const eigene = gemerkteIdsLesen().filter((id) => profilFinden(stand, id));
	const aeltestes = eigene.find((id) => id !== stand.aktiveId);
	if (eigene.length < HOECHSTENS_EIGENE || aeltestes === undefined) return stand;
	await fellow.loeschen(aeltestes, naechsteVersion(stand, jetzt));
	profilVergessen(aeltestes);
	return verdraengen(fellow, await fellow.lesen(), jetzt);
}

function istOffenOhneSynced({ id, synced }: Profil): boolean {
	return istSchreibenOffen(id) && typeof synced !== 'boolean';
}

function profilFinden({ profile }: Stand, id: string | null): Profil | undefined {
	return profile.find(
		(profil) =>
			profil.id === id &&
			!profil.deletedAt &&
			(profil.folder === undefined || profil.folder === CUSTOM_FOLDER)
	);
}

async function abwarten(
	fellow: Fellow,
	stand: Stand,
	erfuellt: (stand: Stand) => boolean
): Promise<Stand> {
	while (!erfuellt(stand)) {
		await new Promise((weiter) => setTimeout(weiter, ABSTAND));
		stand = await fellow.lesen();
	}
	return stand;
}
