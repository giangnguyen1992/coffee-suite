import { figurWaehlen } from '#lib/server/rezeptbuch/index.ts';
import type { Beispielstand } from './beispielstaende';
import { leerenUndFuellen } from './leeren';
import { neuePackungAnlegen } from './neuePackung';
import { fotosVorbereiten, regalFuellen } from './vollesRegal';

type Fuellung = () => void;

const nurFiguren = () => figurenVerteilen;

const VORBEREITUNGEN: Record<Beispielstand, () => Fuellung | Promise<Fuellung>> = {
	leer: () => () => {},
	alltag: nurFiguren,
	'neue-packung': () => () => {
		figurenVerteilen();
		neuePackungAnlegen(new Date());
	},
	'claude-war-da': nurFiguren,
	'volles-regal': async () => {
		const fotos = await fotosVorbereiten();
		return () => {
			figurenVerteilen();
			regalFuellen(fotos, new Date());
		};
	},
	zeugnisse: nurFiguren
};

export async function beispielstandLaden(stand: Beispielstand): Promise<void> {
	leerenUndFuellen(await VORBEREITUNGEN[stand]());
}

function figurenVerteilen(): void {
	figurWaehlen('G', 'bohne');
	figurWaehlen('H', 'tropfen');
}
