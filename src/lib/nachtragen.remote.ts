import { z } from 'zod';
import { command } from '$app/server';
import * as theke from '#lib/server/theke/index.ts';
import type { Handwert } from './handwerte.ts';
import { istErlaubterWert } from './shotwerte.ts';
import { stand } from './theke.remote.ts';

const bestellungId = z.int();
const shotId = z.uuid();
const handwert = (feld: Handwert) =>
	z
		.number()
		.refine((zahl) => istErlaubterWert(feld, zahl), `Diesen Wert gibt es für ${feld} nicht`)
		.nullable();

export const nachtragen = command(
	z.object({
		bestellungId,
		shotId,
		ertrag: handwert('ertrag'),
		sekundenDisplay: handwert('sekundenDisplay')
	}),
	async (nachtrag): Promise<theke.Nachtragsergebnis> => {
		const { stand: _, ...ergebnis } = await theke.nachtragen({ ...nachtrag, jetzt: new Date() });
		void stand().refresh();
		return ergebnis;
	}
);

export const gabKeinen = command(z.object({ bestellungId }), (abgesagte): theke.Absage => {
	const { stand: _, ...absage } = theke.gabKeinen({ ...abgesagte, jetzt: new Date() });
	void stand().refresh();
	return absage;
});

export const verlorenenShotAbbrechen = command(
	z.object({ shotId, bestellungId }),
	(verlorener): { istNochOffen: boolean } => {
		const { personen } = theke.shotAbbrechen({ shotId: verlorener.shotId, jetzt: new Date() });
		void stand().refresh();
		const offene = personen.flatMap(({ bestellungen }) => bestellungen);
		return { istNochOffen: offene.some(({ id }) => id === verlorener.bestellungId) };
	}
);
