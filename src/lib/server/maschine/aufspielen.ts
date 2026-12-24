import { CUSTOM_FOLDER } from 'fellow-es1';
import { bereichPruefen, grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { fellowAdresseLesen } from '../umgebung';
import { fellowAnmelden, type Fellow, type Profil, type Stand } from './fellow';
import {
	antippenMerken,
	fellowIdLesen,
	fellowIdMerken,
	personIdLesen,
	rezeptversionMerken
} from './gemerkt';
import { entspricht, sollprofil, type Aufspieleingabe, type Sollprofil } from './profil';

export type Aufspielergebnis =
	| { ergebnis: 'aktiv'; name: string }
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] }
	| { ergebnis: 'nicht-erreichbar' }
	| { ergebnis: 'keine-fellow' };

const GEDULD = 10_000;
const ABSTAND = 500;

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

	return nacheinander(() => uebertragen({ ...eingabe, personId, host, soll }));
}

function nacheinander<Ergebnis>(arbeit: () => Promise<Ergebnis>): Promise<Ergebnis> {
	const dieser = letzterAufruf.then(arbeit);
	letzterAufruf = dieser.catch(() => undefined);
	return dieser;
}

async function uebertragen({
	personId,
	getraenk,
	rezeptversion,
	jetzt,
	host,
	soll
}: Aufspieleingabe & {
	personId: number;
	host: string;
	soll: Sollprofil;
}): Promise<Aufspielergebnis> {
	const ende = performance.now() + GEDULD;
	const platz = { personId, getraenk };
	antippenMerken(platz, jetzt);

	const fellow = await fellowAnmelden(host);
	let stand = await fellow.lesen();
	const gemerkte = fellowIdLesen(platz);
	const bisheriges = profilFinden(stand, gemerkte);
	let id = gemerkte;
	if (id === null || !bisheriges) {
		id = await fellow.anlegen(soll, naechsteVersion(stand, jetzt));
		fellowIdMerken(platz, id, jetzt);
		stand = await fellow.lesen();
	} else if (!entspricht(bisheriges, soll)) {
		await fellow.aendern(id, soll, naechsteVersion(stand, jetzt));
		stand = await fellow.lesen();
	}

	const istUebertragen = (stand: Stand) => {
		const eigenes = profilFinden(stand, id);
		return eigenes?.synced === true && entspricht(eigenes, soll);
	};
	const uebertragener = await abwarten(fellow, stand, istUebertragen, ende);
	if (!uebertragener) return { ergebnis: 'nicht-erreichbar' };

	if (uebertragener.aktiveId !== id) {
		await fellow.umschalten(id, naechsteVersion(uebertragener, jetzt));
		const istAktiv = (stand: Stand) => stand.aktiveId === id && istUebertragen(stand);
		if (!(await abwarten(fellow, await fellow.lesen(), istAktiv, ende))) {
			return { ergebnis: 'nicht-erreichbar' };
		}
	}
	rezeptversionMerken(id, rezeptversion.id);
	return { ergebnis: 'aktiv', name: soll.title };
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
	erfuellt: (stand: Stand) => boolean,
	ende: number
): Promise<Stand | null> {
	while (!erfuellt(stand)) {
		const rest = ende - performance.now();
		if (rest <= 0) return null;
		await new Promise((weiter) => setTimeout(weiter, Math.min(ABSTAND, rest)));
		stand = await fellow.lesen();
	}
	return stand;
}
