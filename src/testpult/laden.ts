import { figurWaehlen } from '#lib/server/rezeptbuch/index.ts';
import type { Beispielstand } from './beispielstaende';
import { leerenUndFuellen } from './leeren';

const FUELLUNGEN: Record<Beispielstand, () => void> = {
	leer: () => {},
	alltag: figurenVerteilen,
	'neue-packung': figurenVerteilen,
	'claude-war-da': figurenVerteilen,
	'volles-regal': figurenVerteilen,
	zeugnisse: figurenVerteilen
};

export function beispielstandLaden(stand: Beispielstand): void {
	leerenUndFuellen(FUELLUNGEN[stand]);
}

function figurenVerteilen(): void {
	figurWaehlen('G', 'bohne');
	figurWaehlen('H', 'tropfen');
}
