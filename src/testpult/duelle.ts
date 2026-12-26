import { kirunaTrinken } from './kirunaTrinken';

export function duelleAnlegen(jetzt: Date): void {
	const { flatWhite, cappuccino, erster, bestellt, trinken, tippTrinken } = kirunaTrinken(jetzt);
	trinken(bestellt('G', 'espresso', 25), 25);
	tippTrinken(flatWhite, { shotId: erster.flatWhite, staerke: -1, geschmack: null }, 20);
	const zuViel = { ertrag: 43 };
	tippTrinken(cappuccino, { shotId: erster.cappuccino, staerke: null, geschmack: 1 }, 19, zuViel);
}
