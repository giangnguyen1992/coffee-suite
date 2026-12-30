import type { Kaufurteil } from '#lib/server/geschmack/index.ts';
import type { Roestgrad } from '#lib/server/rezeptbuch/index.ts';
import { ausfuehren, GETRUNKEN, kaufen } from './vollesRegal';
import { packungsleben, type Antwort } from './zeugnisse';

const ERSTE_FUENF: Record<string, Antwort> = {
	Schlafwandler: [0.3, 0.86, 'immer-wieder'],
	'Erste Bahn': [0.18, 0.74, 'immer-wieder'],
	Morgenmuffel: [0.32, 0.66, 'immer-wieder'],
	Leuchtturm: [0.86, 0.24, 'immer-wieder'],
	Eisbrecher: [0.6, 0.46, 'gern-mal']
};

const ANFAENGE = 'Nebel Hafen Anker Wander Morgen Sturm Kiosk Mond Kachel Garten Fähr Ufer'.split(
	' '
);
const ENDEN = 'krähe licht mann glück bande pfote zeit kante lied'.split(' ');
const ROESTEREIEN = ['Kutterkaffee', 'Halbmond', 'Fjordlabor'];
const ROESTGRADE: Roestgrad[] = ['dunkel', 'mittel', 'hell'];
const AUFBEREITUNGEN = ['gewaschen', 'natural', 'Honey', 'anaerob', 'nass geschält', null];
const HERKUENFTE = ['BR', 'ET', 'ID', 'CO, PE', 'KE', 'BR, ET', 'IN', '', 'GT', 'US', 'RW'];

const DUNKLE_ECKE = { x: 0.2, y: 0.74, bohnen: 14 };
const HELLE_ECKE = { x: 0.74, y: 0.3, bohnen: 9 };
const AUSREISSER: Antwort = [0.9, 0.93, 'immer-wieder'];
const DREIMAL_DIESELBE: Antwort[] = [
	[0.5, 0.6, 'gern-mal'],
	[0.5, 0.6, 'gern-mal'],
	[0.5, 0.6, 'nicht-nochmal']
];
const ALLE = 100;
const JEDE_WIEVIELTE_VON_HELENA = 10 / 3;

export function erstenGeschmackAnlegen(jetzt: Date): void {
	const { vor, austrinken } = packungsleben(jetzt);
	GETRUNKEN.filter(([name]) => name in ERSTE_FUENF).forEach((kurz, i) => {
		const [tage, antwort] = [20 + 12 * i, ERSTE_FUENF[kurz[0]]];
		if (antwort) austrinken(kaufen(ausfuehren(kurz), vor(tage)), { G: antwort }, tage);
	});
}

export function hundertBohnenAnlegen(jetzt: Date): void {
	const { vor, austrinken } = packungsleben(jetzt);
	const antworten = [
		AUSREISSER,
		...DREIMAL_DIESELBE,
		...eckeFuellen(DUNKLE_ECKE),
		...eckeFuellen(HELLE_ECKE)
	];
	for (let i = 0; antworten.length < ALLE; i++) antworten.push(verstreuen(i));

	antworten.forEach((antwort, i) => {
		const tage = 12 + 7 * i;
		const angaben = ausfuehren([
			`${ANFAENGE[i % 12]}${ENDEN[(i + Math.floor(i / 12)) % 9]}`,
			ROESTEREIEN[i % 3] ?? '',
			ROESTGRADE[Math.floor(antwort[0] * 2.99)] ?? 'mittel',
			HERKUENFTE[i % HERKUENFTE.length] ?? '',
			''
		]);
		const aufbereitung = AUFBEREITUNGEN[(i * 5 + Math.floor(i / 6)) % 6];
		const packung = kaufen({ ...angaben, processing: aufbereitung }, vor(tage));
		const trinktHelena = i % JEDE_WIEVIELTE_VON_HELENA < 1;
		austrinken(packung, trinktHelena ? { G: antwort, H: spiegeln(antwort) } : { G: antwort }, tage);
	});
}

function eckeFuellen({ x, y, bohnen }: typeof DUNKLE_ECKE): Antwort[] {
	return Array.from({ length: bohnen }, (_, i) => {
		const weite = 0.14 * Math.sqrt(i / bohnen);
		return stelle(x + weite * Math.cos(2.4 * i), y + weite * Math.sin(2.4 * i), 'immer-wieder');
	});
}

function verstreuen(i: number): Antwort {
	const [x, y] = [(0.5 + 0.7549 * i) % 1, (0.5 + 0.5698 * i) % 1];
	const naeheZu = (ecke: typeof DUNKLE_ECKE) => Math.hypot(x - ecke.x, y - ecke.y);
	const istNett = Math.min(naeheZu(DUNKLE_ECKE), naeheZu(HELLE_ECKE)) < 0.36;
	return stelle(0.03 + x * 0.94, 0.03 + y * 0.94, istNett ? 'gern-mal' : 'nicht-nochmal');
}

function spiegeln([x, y, kaufurteil]: Antwort): Antwort {
	return stelle(1 - x, 1 - y, kaufurteil);
}

function stelle(x: number, y: number, kaufurteil: Kaufurteil): Antwort {
	return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, kaufurteil];
}
