import { kirunaTrinken } from './kirunaTrinken';

const VIEL_ZU_SCHNELL = { laufzeit: 6 };
const VIEL_ZU_LANGSAM = { laufzeit: 21 };

export function auffaelligeAnlegen(jetzt: Date): void {
	const { flatWhite, erster, bestellt, trinken, tippTrinken } = kirunaTrinken(jetzt);
	const regler = { shotId: erster.flatWhite, staerke: -1, geschmack: null };
	tippTrinken(flatWhite, regler, 20, VIEL_ZU_SCHNELL);
	trinken(bestellt('H', 'cappuccino', 19), 19, VIEL_ZU_LANGSAM);
}
