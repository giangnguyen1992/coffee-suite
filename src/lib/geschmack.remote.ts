import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { command, query } from '$app/server';
import * as geschmack from '#lib/server/geschmack/index.ts';
import * as geschmacksseite from '#lib/server/geschmacksstand.ts';
import * as stand from '#lib/server/zeugnisstand.ts';

const einer = z.object({ packungId: z.int(), kuerzel: z.string() });
const mehrere = einer.extend({ kuerzel: z.array(z.string()).min(1) });

export const geschmacksstand = query(
	z.string(),
	(kuerzel) => geschmacksseite.geschmacksstand(kuerzel) ?? error(404)
);

export const zeugnisstand = query(
	z.int(),
	(packungId) => stand.zeugnisstand(packungId, new Date()) ?? error(404)
);

export const zeugnisSpeichern = command(
	einer.extend({
		stelle: geschmack.stelleSchema.optional(),
		kaufurteil: geschmack.kaufurteilSchema.optional()
	}),
	(antwort) =>
		geaendert(
			antwort.packungId,
			geschmack.zeugnisSpeichern({ ...antwort, quelle: 'app', jetzt: new Date() })
		)
);

export const bestaetigen = command(mehrere, (runde) =>
	geaendert(runde.packungId, stand.alleBestaetigen(runde, new Date()))
);

export const spaeter = command(mehrere.extend({ weissNichtMehr: z.boolean() }), (runde) =>
	geaendert(runde.packungId, stand.alleSpaeter(runde, new Date()))
);

function geaendert<Ergebnis>(packungId: number, ergebnis: Ergebnis): Ergebnis {
	void zeugnisstand(packungId).refresh();
	return ergebnis;
}
