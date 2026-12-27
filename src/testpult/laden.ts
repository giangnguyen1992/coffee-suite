import { figurWaehlen } from '#lib/server/rezeptbuch/index.ts';
import { alltagAnlegen } from './alltag';
import { alteGetraenkeAnlegen } from './alteGetraenke';
import { auffaelligeAnlegen } from './auffaellig';
import type { Beispielstand } from './beispielstaende';
import { gealterteBohneAnlegen } from './bohneGealtert';
import { claudeWarDaAnlegen } from './claudeWarDa';
import { duelleAnlegen } from './duelle';
import { erstenGeschmackAnlegen, hundertBohnenAnlegen } from './geschmacksstaende';
import { langenVerlaufAnlegen } from './langerVerlauf';
import { leerenUndFuellen } from './leeren';
import { mutigHeuteAnlegen } from './mutigHeute';
import { neuePackungAnlegen } from './neuePackung';
import { fotosVorbereiten, regalFuellen } from './vollesRegal';
import { zeugnisseAnlegen } from './zeugnisse';

type Fuellung = () => void;

const VORBEREITUNGEN: Record<Beispielstand, () => Fuellung | Promise<Fuellung>> = {
	leer: () => () => {},
	alltag: () => () => {
		figurenVerteilen();
		alltagAnlegen(new Date());
	},
	'neue-packung': () => () => {
		figurenVerteilen();
		neuePackungAnlegen(new Date());
	},
	'claude-war-da': () => () => {
		figurenVerteilen();
		claudeWarDaAnlegen(new Date());
	},
	'volles-regal': async () => {
		const fotos = await fotosVorbereiten();
		return () => {
			figurenVerteilen();
			regalFuellen(fotos, new Date());
		};
	},
	zeugnisse: () => () => {
		figurenVerteilen();
		zeugnisseAnlegen(new Date());
	},
	'erster-geschmack': () => () => {
		figurenVerteilen();
		erstenGeschmackAnlegen(new Date());
	},
	'hundert-bohnen': () => () => {
		figurenVerteilen();
		hundertBohnenAnlegen(new Date());
	},
	'bohne-gealtert': () => () => {
		figurenVerteilen();
		gealterteBohneAnlegen(new Date());
	},
	duelle: () => () => {
		figurenVerteilen();
		duelleAnlegen(new Date());
	},
	'mutig-heute': () => () => {
		figurenVerteilen();
		mutigHeuteAnlegen(new Date());
	},
	auffaellig: () => () => {
		figurenVerteilen();
		auffaelligeAnlegen(new Date());
	},
	'langer-verlauf': () => () => {
		figurenVerteilen();
		langenVerlaufAnlegen(new Date());
	},
	'alte-getraenke': () => () => {
		figurenVerteilen();
		alteGetraenkeAnlegen(new Date());
	}
};

export async function beispielstandLaden(stand: Beispielstand): Promise<void> {
	leerenUndFuellen(await VORBEREITUNGEN[stand]());
}

function figurenVerteilen(): void {
	figurWaehlen('G', 'bohne');
	figurWaehlen('H', 'tropfen');
}
