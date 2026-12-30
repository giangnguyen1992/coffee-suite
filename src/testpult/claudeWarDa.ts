import { STUNDE } from '#lib/dauer.ts';
import { save, saveStartingSuggestion } from '#lib/server/beanCatalog/index.ts';
import { zeugnisSpeichern } from '#lib/server/geschmack/index.ts';
import {
	bestellen,
	mahlgradAufAnsage,
	mitrueckenVorschlagen,
	packungLeer,
	packungOeffnen,
	shotAufAnsage,
	tippAblegen
} from '#lib/server/rezeptbuch/index.ts';
import { kirunaTrinken } from './kirunaTrinken';

const STUNDEN_JE_TAG = 24;
const ETWAS_ZU_SCHNELL = { laufzeit: 9 };

export function claudeWarDaAnlegen(jetzt: Date): void {
	const vor = (stunden: number) => new Date(jetzt.getTime() - stunden * STUNDE);
	polarlichtTrinken(vor);
	kaimauerEintragen(vor);
	const { giangs, helenas, bestellt, trinken } = kirunaTrinken(jetzt);
	const { kuerzel, bohneId, getraenk } = giangs;
	trinken(bestellt(kuerzel, getraenk, 20), 20, ETWAS_ZU_SCHNELL);
	helenasMilchgetraenkEintragen(helenas, vor);
	trinken(bestellt(kuerzel, getraenk, 3), 3, ETWAS_ZU_SCHNELL);

	const vorEinerStunde = vor(1);
	gespeichert(
		tippAblegen({
			kuerzel,
			bohneId,
			getraenk,
			temperatur: 92,
			mahlgrad: 15,
			begruendung:
				'Der letzte war dir etwas herb. Zwei Grad kühler nimmt das raus, und etwas feiner bleibt er kräftig genug für die Milch.',
			jetzt: vorEinerStunde
		})
	);
	gespeichert(
		mitrueckenVorschlagen({
			bohneId,
			striche: -0.5,
			begruendung: 'Die letzten zwei liefen schneller als sonst, die Bohne wird langsam älter.',
			jetzt: vorEinerStunde
		})
	);
}

function polarlichtTrinken(vor: (stunden: number) => Date): void {
	const { beanId: bohneId, bagId: packungId } = gespeichert(
		save({
			details: {
				name: 'Polarlicht',
				roaster: 'Fjordlabor',
				roastLevel: 'mittel',
				origin: ['CO'],
				tastingNotes: ['Kakao', 'Haselnuss'],
				pastelColor: 'himmel'
			},
			source: 'claude',
			now: vor(21 * STUNDEN_JE_TAG)
		})
	);
	if (packungId === undefined) throw new Error('Polarlicht kam ohne Packung');
	packungOeffnen({ packungId, jetzt: vor(20 * STUNDEN_JE_TAG) });
	const wahl = { kuerzel: 'G', bohneId, getraenk: 'milchgetraenk' } as const;
	bestellen({ ...wahl, jetzt: vor(20 * STUNDEN_JE_TAG - 1) });
	gespeichert(mahlgradAufAnsage({ ...wahl, mahlgrad: 18, jetzt: vor(20 * STUNDEN_JE_TAG - 1.1) }));
	const gemessen = { ertrag: 32.4, sekundenDisplay: 27 };
	gespeichert(
		shotAufAnsage({ nachtrag: wahl, ...gemessen, jetzt: vor(20 * STUNDEN_JE_TAG - 1.2) })
	);
	const vonHelena = { ...wahl, kuerzel: 'H' };
	bestellen({ ...vonHelena, jetzt: vor(12 * STUNDEN_JE_TAG) });
	gespeichert(
		shotAufAnsage({ nachtrag: vonHelena, ...gemessen, jetzt: vor(12 * STUNDEN_JE_TAG - 0.2) })
	);
	packungLeer({ packungId, jetzt: vor(9 * STUNDEN_JE_TAG) });
	zeugnisSpeichern({
		kuerzel: 'G',
		packungId,
		stelle: { fruchtig: 0.2, kraeftig: 0.65 },
		kaufurteil: 'gern-mal',
		quelle: 'claude',
		jetzt: vor(9 * STUNDEN_JE_TAG - 1)
	});
	zeugnisSpeichern({
		kuerzel: 'H',
		packungId,
		kaufurteil: 'immer-wieder',
		quelle: 'claude',
		jetzt: vor(9 * STUNDEN_JE_TAG - 2)
	});
}

function kaimauerEintragen(vor: (stunden: number) => Date): void {
	const { beanId: bohneId } = gespeichert(
		save({
			details: {
				name: 'Kaimauer',
				roaster: 'Kutterkaffee',
				roastLevel: 'hell',
				origin: ['KE'],
				tastingNotes: ['Johannisbeere', 'Honig']
			},
			source: 'claude',
			now: vor(6)
		})
	);
	gespeichert(
		saveStartingSuggestion({
			beanId: bohneId,
			milch: {
				ratio: 1.9,
				reason: 'Etwas kürzer als üblich, damit die Beere durch die Milch kommt.'
			},
			espresso: { temperature: 93, reason: 'So empfiehlt es Kutterkaffee für diese Bohne.' },
			now: vor(5.9)
		})
	);
}

function helenasMilchgetraenkEintragen(
	{ bohneId }: { bohneId: number },
	vor: (stunden: number) => Date
): void {
	const wahl = { kuerzel: 'H', bohneId, getraenk: 'milchgetraenk' } as const;
	const { rezeptversionId } = gespeichert(
		mahlgradAufAnsage({ ...wahl, mahlgrad: 17, jetzt: vor(10) })
	);
	gespeichert(
		shotAufAnsage({
			nachtrag: { ...wahl, rezeptversionId },
			ertrag: 36,
			sekundenDisplay: 26,
			urteil: 'besser',
			staerke: 0,
			jetzt: vor(9.5)
		})
	);
}

type Saved = { ergebnis: 'gespeichert' } | { result: 'saved' };

function gespeichert<Ergebnis extends { ergebnis: string } | { result: string }>(
	ergebnis: Ergebnis
): Extract<Ergebnis, Saved> {
	if (!istGespeichert(ergebnis)) throw new Error(`Es kam ${JSON.stringify(ergebnis)}`);
	return ergebnis;
}

function istGespeichert<Ergebnis extends { ergebnis: string } | { result: string }>(
	ergebnis: Ergebnis
): ergebnis is Extract<Ergebnis, Saved> {
	return 'result' in ergebnis ? ergebnis.result === 'saved' : ergebnis.ergebnis === 'gespeichert';
}
