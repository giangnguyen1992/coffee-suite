import { z } from 'zod';
import { command, query } from '$app/server';
import * as offene from '#lib/server/nachfrage.ts';
import * as rezeptbuch from '#lib/server/rezeptbuch/index.ts';
import { lesezeit } from '#lib/server/verlaufsstand.ts';
import { stand } from './theke.remote.ts';

const wahl = z.object({ kuerzel: z.string(), shotId: z.string() });
type Wahl = z.infer<typeof wahl>;

export const nachfrage = query(wahl, (gesuchte) => ({
	offene: offene.nachfrage(gesuchte, new Date()),
	gelesenUm: lesezeit()
}));

export const urteilen = command(
	wahl.extend({ urteil: rezeptbuch.duellurteilSchema }),
	({ urteil, ...gesuchte }) => {
		const jetzt = new Date();
		if (offene.nachfrage(gesuchte, jetzt)?.art !== 'duell')
			return geaendert(gesuchte, 'geschlossen');
		const { shotId } = gesuchte;
		const { ergebnis } = rezeptbuch.urteilen({ shotId, urteil, quelle: 'app', jetzt });
		return geaendert(gesuchte, ergebnis);
	}
);

export const reglerSetzen = command(
	wahl.extend({ regler: z.enum(['staerke', 'geschmack']), stufe: z.int().min(-2).max(2) }),
	({ regler, stufe, ...gesuchte }) => {
		const jetzt = new Date();
		const gespeicherte = offene.nachfrage(gesuchte, jetzt)?.regler;
		if (!gespeicherte) return geaendert(gesuchte, 'geschlossen');
		const { shotId } = gesuchte;
		const neue = { ...gespeicherte, [regler]: stufe };
		return geaendert(gesuchte, rezeptbuch.reglerSetzen({ shotId, ...neue, jetzt }));
	}
);

export const zielUebernehmen = command(
	wahl.extend({ menge: z.number() }),
	({ menge, ...gesuchte }) => {
		const jetzt = new Date();
		const gefragte = offene.nachfrage(gesuchte, jetzt);
		const zielfrage = gefragte?.art === 'duell' ? gefragte.duell.zielfrage : null;
		if (zielfrage?.menge !== menge) return geaendert(gesuchte, 'ueberholt');
		const { ergebnis } = rezeptbuch.neuesZielUebernehmen({ shotId: gesuchte.shotId, jetzt });
		return geaendert(gesuchte, ergebnis);
	}
);

const antwort = wahl.extend({ kennung: z.string() });

export const tippAnnehmen = command(
	antwort,
	({ kennung, ...gesuchte }): rezeptbuch.Annahmeergebnis => {
		const jetzt = new Date();
		const gefragte = offene.nachfrage(gesuchte, jetzt);
		if (!gefragte) return geaendert(gesuchte, { ergebnis: 'ueberholt' });
		return geaendert(gesuchte, rezeptbuch.tippAnnehmen({ ...rezeptVon(gefragte), kennung, jetzt }));
	}
);

export const tippAblehnen = command(antwort, ({ kennung, ...gesuchte }) => {
	const jetzt = new Date();
	const gefragte = offene.nachfrage(gesuchte, jetzt);
	if (!gefragte) return geaendert(gesuchte, 'ueberholt');
	return geaendert(gesuchte, rezeptbuch.tippAblehnen({ ...rezeptVon(gefragte), kennung, jetzt }));
});

function rezeptVon({ kuerzel, bohneId, getraenk }: offene.Nachfrage) {
	return { kuerzel, bohneId, getraenk };
}

function geaendert<Ergebnis>(gesuchte: Wahl, ergebnis: Ergebnis): Ergebnis {
	void stand().refresh();
	void nachfrage(gesuchte).refresh();
	return ergebnis;
}
