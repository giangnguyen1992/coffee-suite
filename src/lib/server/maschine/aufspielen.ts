import { CUSTOM_FOLDER } from 'fellow-es1';
import { bereichPruefen, grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { fellowAdresseLesen } from '../umgebung';
import type { Fellow, Profil, Stand } from './fellow';
import {
	antippenMerken,
	fellowIdLesen,
	fellowIdMerken,
	gemerkteIdsLesen,
	personIdLesen,
	profilVergessen,
	rezeptversionMerken
} from './gemerkt';
import { mitFellow, type Fellowproblem } from './mitFellow';
import { nachwirkungBeginnen, wirktNach } from './nachwirkung';
import { entspricht, sollprofil, type Aufspieleingabe, type Sollprofil } from './profil';

export type Aufspielergebnis =
	| { ergebnis: 'aktiv'; name: string }
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] }
	| { ergebnis: 'keine-fellow' }
	| Fellowproblem;

const ABSTAND = 500;
const HOECHSTENS_EIGENE = 8;

let letzterAufruf: Promise<unknown> = Promise.resolve();

export async function aufspielen(eingabe: Aufspieleingabe): Promise<Aufspielergebnis> {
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

type Auftrag = Aufspieleingabe & { personId: number; host: string; soll: Sollprofil };

async function anDerReihe(auftrag: Auftrag): Promise<Aufspielergebnis> {
	const { host } = auftrag;
	const immerUmschalten = wirktNach(host);
	let hatGeschrieben = false;
	let istBestaetigt = false;
	antippenMerken(auftrag, auftrag.jetzt);
	try {
		const ergebnis = await mitFellow(host, (fellow) =>
			uebertragen(fellow, auftrag, immerUmschalten, () => (hatGeschrieben = true))
		);
		istBestaetigt = ergebnis.ergebnis === 'aktiv';
		return ergebnis;
	} finally {
		if (hatGeschrieben && !istBestaetigt) nachwirkungBeginnen(host);
	}
}

async function uebertragen(
	fellow: Fellow,
	{ personId, getraenk, rezeptversion, jetzt, host, soll }: Auftrag,
	immerUmschalten: boolean,
	schreibtGleich: () => void
): Promise<Aufspielergebnis> {
	const platz = { personId, getraenk };
	let stand = await fellow.lesen();
	const gemerkte = fellowIdLesen(platz);
	const bisheriges = profilFinden(stand, gemerkte);
	let id = gemerkte;
	if (id === null || !bisheriges) {
		schreibtGleich();
		stand = await verdraengen(fellow, stand, jetzt);
		id = await fellow.anlegen(soll, naechsteVersion(stand, jetzt));
		fellowIdMerken(platz, id, jetzt);
		stand = await fellow.lesen();
	} else if (!entspricht(bisheriges, soll)) {
		schreibtGleich();
		await fellow.aendern(id, soll, naechsteVersion(stand, jetzt));
		stand = await fellow.lesen();
	}

	const istUebertragen = (stand: Stand) => {
		const eigenes = profilFinden(stand, id);
		return eigenes?.synced === true && entspricht(eigenes, soll);
	};
	stand = await abwarten(fellow, stand, istUebertragen);

	if (immerUmschalten || stand.aktiveId !== id) {
		schreibtGleich();
		if (immerUmschalten) nachwirkungBeginnen(host);
		await fellow.umschalten(id, naechsteVersion(stand, jetzt));
		const istAktiv = (stand: Stand) => stand.aktiveId === id && istUebertragen(stand);
		await abwarten(fellow, await fellow.lesen(), istAktiv);
	}
	rezeptversionMerken(id, rezeptversion.id);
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

function profilFinden({ profile }: Stand, id: string | null): Profil | undefined {
	return profile.find(
		(profil) =>
			profil.id === id &&
			!profil.deletedAt &&
			(profil.folder === undefined || profil.folder === CUSTOM_FOLDER)
	);
}

function naechsteVersion({ hoechsteVersion }: Stand, jetzt: Date): number {
	return Math.max(hoechsteVersion + 1, Math.floor(jetzt.getTime() / 1000));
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
