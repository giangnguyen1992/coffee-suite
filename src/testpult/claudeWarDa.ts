import { mitrueckenVorschlagen, tippAblegen } from '#lib/server/rezeptbuch/index.ts';
import { kirunaTrinken } from './kirunaTrinken';

const STUNDE = 60 * 60 * 1000;
const ETWAS_ZU_SCHNELL = { laufzeit: 9 };

export function claudeWarDaAnlegen(jetzt: Date): void {
	const { flatWhite, bestellt, trinken } = kirunaTrinken(jetzt);
	const { kuerzel, bohneId, getraenk } = flatWhite;
	for (const stunden of [20, 3]) {
		trinken(bestellt(kuerzel, getraenk, stunden), stunden, ETWAS_ZU_SCHNELL);
	}

	const vorEinerStunde = new Date(jetzt.getTime() - STUNDE);
	const getippter = tippAblegen({
		kuerzel,
		bohneId,
		getraenk,
		temperatur: 92,
		mahlgrad: 15,
		begruendung:
			'Der letzte war dir etwas herb. Zwei Grad kühler nimmt das raus, und etwas feiner bleibt er kräftig genug für die Milch.',
		jetzt: vorEinerStunde
	});
	if (getippter.ergebnis !== 'gespeichert') throw new Error(`Es kam ${getippter.ergebnis}`);
	const mitgerueckt = mitrueckenVorschlagen({
		bohneId,
		striche: -0.5,
		begruendung: 'Die letzten zwei liefen schneller als sonst, die Bohne wird langsam älter.',
		jetzt: vorEinerStunde
	});
	if (mitgerueckt.ergebnis !== 'gespeichert') throw new Error(`Es kam ${mitgerueckt.ergebnis}`);
}
