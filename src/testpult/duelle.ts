import { kirunaTrinken } from './kirunaTrinken';

export function duelleAnlegen(jetzt: Date): void {
	const { giangs, helenas, erster, bestellt, trinken, tippTrinken } = kirunaTrinken(jetzt);
	trinken(bestellt('G', 'espresso', 25), 25);
	tippTrinken(giangs, { shotId: erster.giangs, staerke: -1, geschmack: null }, 20);
	const zuViel = { ertrag: 43 };
	tippTrinken(helenas, { shotId: erster.helenas, staerke: null, geschmack: 1 }, 19, zuViel);
}
