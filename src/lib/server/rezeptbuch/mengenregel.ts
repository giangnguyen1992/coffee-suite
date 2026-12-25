import { aufZehntel, ohneRechenrest } from './werte';
import type { Urteil } from './zeitregel';

const GETROFFEN_BIS = 0.15;

export type Menge = 'getroffen' | 'zu-wenig' | 'zu-viel';
export type Mengengrund =
	| 'groeber-mahlen'
	| 'feiner-mahlen'
	| 'maschine-pruefen'
	| 'menge-passt-nicht';

export function ertragVon({ dosis, verhaeltnis }: { dosis: number; verhaeltnis: number }): number {
	return aufZehntel(dosis * verhaeltnis);
}

export function mengeBeurteilen(ertrag: number | null, ziel: number): Menge {
	if (ertrag === null || ohneRechenrest(Math.abs(ertrag - ziel) / ziel) <= GETROFFEN_BIS) {
		return 'getroffen';
	}
	return ertrag < ziel ? 'zu-wenig' : 'zu-viel';
}

export function mengengrundFinden(
	menge: Exclude<Menge, 'getroffen'>,
	zeit: Urteil['zeit'],
	vorgeschlageneStriche: number
): Mengengrund {
	if (zeit === 'ohne-urteil') return 'menge-passt-nicht';
	if (menge === 'zu-wenig' && zeit === 'zu-langsam') {
		return vorgeschlageneStriche < 0 ? 'menge-passt-nicht' : 'groeber-mahlen';
	}
	if (menge === 'zu-viel' && zeit === 'zu-schnell') {
		return vorgeschlageneStriche > 0 ? 'menge-passt-nicht' : 'feiner-mahlen';
	}
	return 'maschine-pruefen';
}
