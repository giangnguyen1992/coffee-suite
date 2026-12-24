import {
	naechsteVersion,
	type Fellow,
	type Profil,
	type Sitzungsspeicher,
	type Stand
} from '../lib/server/maschine/fellow.ts';
import { mitFrist } from '../lib/server/maschine/frist.ts';
import { warten } from './warten.ts';

const GEDULD = 30_000;
const ABSTAND = 500;
const NACHLAUF = 4000;

export async function aufraeumen({
	verbinden,
	speicher,
	vorher,
	aktiveId,
	name,
	hatUmgeschaltet,
	istUngewiss
}: {
	verbinden: (signal: AbortSignal) => Promise<Fellow>;
	speicher: Sitzungsspeicher;
	vorher: Stand;
	aktiveId: string;
	name: string;
	hatUmgeschaltet: boolean;
	istUngewiss: boolean;
}): Promise<Stand> {
	const testprofile = ({ profile }: Stand) =>
		profile.filter(
			(profil) =>
				istDa(profil) && profil.title === name && !vorher.profile.some(({ id }) => id === profil.id)
		);
	let mussZurueck = hatUmgeschaltet;

	async function versuchen(fellow: Fellow): Promise<Stand | null> {
		let stand = await fellow.lesen();
		if (mussZurueck || stand.aktiveId !== aktiveId) {
			await fellow.umschalten(aktiveId, naechsteVersion(stand, new Date()));
			await warten(NACHLAUF);
			stand = await fellow.lesen();
			if (stand.aktiveId !== aktiveId) return null;
			mussZurueck = false;
		}
		for (const { id } of testprofile(stand)) {
			await fellow.loeschen(id, naechsteVersion(stand, new Date()));
			stand = await fellow.lesen();
		}
		const istSauber = stand.aktiveId === aktiveId && testprofile(stand).length === 0;
		return istSauber ? stand : null;
	}

	return mitFrist(GEDULD, async (signal) => {
		if (istUngewiss) await warten(NACHLAUF);
		for (;;) {
			signal.throwIfAborted();
			const stand = await verbinden(signal)
				.then(versuchen)
				.catch((fehler: unknown) => {
					if (!speicher.sitzung) throw fehler;
					return null;
				});
			if (stand) return stand;
			await warten(ABSTAND);
		}
	});
}

export function istDa({ deletedAt }: Profil): boolean {
	return !deletedAt;
}
