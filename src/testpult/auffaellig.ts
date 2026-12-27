import { kirunaTrinken } from './kirunaTrinken';

const VIEL_ZU_SCHNELL = { laufzeit: 6 };
const VIEL_ZU_LANGSAM = { laufzeit: 21 };

export function auffaelligeAnlegen(jetzt: Date): void {
	const { giangs, erster, bestellt, trinken, tippTrinken } = kirunaTrinken(jetzt);
	const regler = { shotId: erster.giangs, staerke: -1, geschmack: null };
	tippTrinken(giangs, regler, 20, VIEL_ZU_SCHNELL);
	trinken(bestellt('H', 'milchgetraenk', 19), 19, VIEL_ZU_LANGSAM);
}
