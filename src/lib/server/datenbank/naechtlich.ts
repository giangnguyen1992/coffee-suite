import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { einmalMelden } from '../reporting';
import { kopieAnlegen, kopienAuflisten } from './kopie';

export function naechtlicheKopienPlanen(pfad: string): void {
	const pruefen = () => void naechtlichPruefen(pfad, new Date());
	setTimeout(() => {
		pruefen();
		setInterval(pruefen, STUNDE).unref();
	}, 2 * MINUTE).unref();
}

export async function naechtlichPruefen(pfad: string, jetzt: Date): Promise<void> {
	try {
		if (istFaellig(pfad, jetzt)) await kopieAnlegen(pfad, 'naechtlich', { jetzt });
	} catch (ursache) {
		const fehler = new Error('Die nächtliche Kopie ist misslungen', { cause: ursache });
		einmalMelden(fehler, {}, jetzt.getTime());
	}
}

function istFaellig(pfad: string, jetzt: Date): boolean {
	const seit = letztesMalDreiUhr(jetzt);
	return !kopienAuflisten(pfad).some(
		({ art, zeitpunkt }) => art === 'naechtlich' && zeitpunkt >= seit && zeitpunkt <= jetzt
	);
}

function letztesMalDreiUhr(jetzt: Date): Date {
	const drei = new Date(jetzt);
	drei.setHours(3, 0, 0, 0);
	if (drei > jetzt) drei.setDate(drei.getDate() - 1);
	return drei;
}
