import { letzteAenderung } from './grundwert';
import { offenePackung } from './packung';

export function eingestelltePackung(bohneId: number) {
	const packungId = offenePackung(bohneId);
	const letzte = packungId === null ? null : letzteAenderung(packungId);
	return letzte && { packungId: letzte.packungId, grundwert: letzte.auf };
}
