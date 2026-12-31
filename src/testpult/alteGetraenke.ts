import { STUNDE } from '#lib/dauer.ts';
import { datenbank } from '#lib/server/datenbank/index.ts';
import { tippAblegen, urteilen } from '#lib/server/rezeptbuch/index.ts';
import { kirunaTrinken } from './kirunaTrinken';

export function alteGetraenkeAnlegen(jetzt: Date): void {
	const vor = (stunden: number) => new Date(jetzt.getTime() - stunden * STUNDE);
	const { giangs, helenas, erster, bestellt, trinken, tippTrinken } = kirunaTrinken(jetzt);
	tippTrinken(giangs, { shotId: erster.giangs, staerke: -1, geschmack: null }, 30);
	const beurteilter = { shotId: erster.helenas, staerke: null, geschmack: 1 };
	const shotId = tippTrinken(helenas, beurteilter, 29);
	urteilen({ shotId, urteil: 'schlechter', quelle: 'claude', jetzt: vor(28) });
	tippAblegen({
		kuerzel: 'G',
		bohneId: giangs.bohneId,
		getraenk: 'milchgetraenk',
		temperatur: 92,
		begruendung: 'Zwei Grad kühler, dann bleibt er in der wenigen Milch schön rund.',
		jetzt: vor(27)
	});
	weglegen('G', 'flat-white');
	weglegen('H', 'cappuccino');

	trinken(bestellt('G', 'milchgetraenk', 10), 10, { quelle: 'claude' });
	trinken(bestellt('H', 'milchgetraenk', 9), 9);
	datenbank().exec(`
		UPDATE shot SET gezogen_als = 'latte' WHERE gezogen_als IS NULL;
		UPDATE rezept SET herkunft = 'eigenes-milchgetraenk'
		WHERE getraenk = 'milchgetraenk' AND herkunft = 'tabelle'`);
	trinken(bestellt('G', 'milchgetraenk', 2), 2, { quelle: 'claude' });
}

function weglegen(kuerzel: string, name: 'flat-white' | 'cappuccino'): void {
	datenbank()
		.prepare(
			`UPDATE rezept SET getraenk = @name
			WHERE getraenk = 'milchgetraenk'
				AND person_id = (SELECT id FROM person WHERE kuerzel = @kuerzel)`
		)
		.run({ kuerzel, name });
	datenbank()
		.prepare(
			`UPDATE shot SET gezogen_als = @name
			WHERE rezeptversion_id IN (
				SELECT rezeptversion.id FROM rezeptversion JOIN rezept ON rezept.id = rezept_id
				WHERE getraenk = @name
			)`
		)
		.run({ name });
}
