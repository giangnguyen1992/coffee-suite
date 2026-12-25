import { PLAN_VOR_TROPFEN } from './druckplan.ts';
import { wertBei, type Messreihe } from './messreihe.ts';

export type Masse = { breite: number; hoehe: number; kopfUnten: number; figur: number };
export type Skala = ReturnType<typeof skalaBilden>;

const BODEN = 0.86;
const HUB = 0.46;
const HUB_MINDESTENS = 0.12;
const FIGUR_MIT_SPRUNG = 1.06;
const STAUCHUNG = 0.05;
const FEINHEIT = 1.5;
const WELLE_KLINGT_AB = 7;
const STREIFEN = 30;
const GLAETTEN_MS = 400;
const CREMA = ['#a85a2c', '#d08a4a', '#f0c078'] as const;
const CREMA_BLOND_NACH = 25;

export function skalaBilden(
	{ breite, hoehe, kopfUnten, figur }: Masse,
	zielmenge: number,
	bis: number
) {
	const boden = BODEN * hoehe;
	const hoechsterFuss = kopfUnten + FIGUR_MIT_SPRUNG * figur;
	const hub = Math.max(
		HUB_MINDESTENS * hoehe,
		Math.min(HUB * hoehe, (boden - hoechsterFuss) / (1 + STAUCHUNG))
	);
	return {
		breite,
		hoehe,
		boden,
		hoechsterFuss,
		einheit: figur / 19,
		x: (sekunde: number) => ((sekunde + PLAN_VOR_TROPFEN) / (bis + PLAN_VOR_TROPFEN)) * breite,
		sekunde: (x: number) => (x / breite) * (bis + PLAN_VOR_TROPFEN) - PLAN_VOR_TROPFEN,
		y: (gramm: number) => boden - hub * stauchen(gramm / zielmenge)
	};
}

function stauchen(anteil: number): number {
	if (anteil <= 1) return Math.max(0, anteil);
	return 1 + STAUCHUNG * (1 - Math.exp((1 - anteil) / STAUCHUNG));
}

function geglaettet(reihe: Messreihe, ms: number, bis: number): number {
	const spanne = Math.max(0, Math.min(GLAETTEN_MS, ms, bis - ms));
	const werte = [-1, -0.5, 0, 0.5, 1].map((anteil) => wertBei(reihe, ms + anteil * spanne).gramm);
	return werte.reduce((summe, gramm) => summe + gramm, 0) / werte.length;
}

export function bergmaler(leinwand: HTMLCanvasElement) {
	const stift = leinwand.getContext('2d');
	let gemalteSkala: Skala | undefined;
	let gemaltBis = 0;
	let feinheit = 1;
	let kaffee = '';
	let crema: CanvasGradient | undefined;

	function vonVorn(skala: Skala): void {
		feinheit = Math.min(devicePixelRatio, FEINHEIT);
		leinwand.width = Math.round(skala.breite * feinheit);
		leinwand.height = Math.round(skala.hoehe * feinheit);
		stift?.setTransform(feinheit, 0, 0, feinheit, 0, 0);
		kaffee = getComputedStyle(leinwand).color;
		crema = stift?.createLinearGradient(skala.x(0), 0, skala.x(CREMA_BLOND_NACH), 0);
		CREMA.forEach((farbe, stelle) => crema?.addColorStop(stelle / (CREMA.length - 1), farbe));
		gemalteSkala = skala;
		gemaltBis = 0;
	}

	return {
		malen(skala: Skala, reihe: Messreihe, ms: number, kraft: number, uhr: number): number {
			if (gemalteSkala !== skala) vonVorn(skala);
			const { einheit, boden, breite, hoehe } = skala;
			const kante = skala.x(ms / 1000);
			const streifenAb = Math.min(gemaltBis, kante) - STREIFEN * einheit;
			const ab = Math.max(0, Math.floor(streifenAb * feinheit) / feinheit);
			gemaltBis = kante;
			const welle = (abstand: number) =>
				1.5 *
				einheit *
				kraft *
				Math.exp(-abstand / (WELLE_KLINGT_AB * einheit)) *
				Math.cos(abstand / (2.1 * einheit) - uhr * 5);
			const oberkante = (x: number) =>
				skala.y(geglaettet(reihe, skala.sekunde(x) * 1000, ms)) - welle(kante - x);
			const kamm = Math.min(boden, oberkante(kante));
			if (!stift || !crema) return kamm;

			const haut = new Path2D();
			const schritt = Math.max(3, einheit / 2);
			const anfang = Math.max(skala.x(0), (Math.floor(ab / schritt) - 1) * schritt);
			haut.moveTo(anfang, Math.min(boden, oberkante(anfang)));
			for (let x = (Math.floor(anfang / schritt) + 1) * schritt; x < kante; x += schritt) {
				haut.lineTo(x, oberkante(x));
			}
			haut.lineTo(kante, kamm);
			const spitze = Math.min((3 + 5.5 * kraft) * einheit * Math.ceil(kraft), boden - kamm);
			if (spitze > 1) {
				haut.bezierCurveTo(
					kante + spitze * 0.5,
					kamm - spitze * 0.18 * kraft,
					kante + spitze * 1.08,
					kamm + spitze * 0.1,
					kante + spitze,
					kamm + spitze * 0.6
				);
			}
			const berg = new Path2D(haut);
			if (spitze > 1) {
				berg.bezierCurveTo(
					kante + spitze * 0.85,
					kamm + spitze * 0.34,
					kante + spitze * 0.42,
					kamm + spitze * 0.5,
					kante + spitze * 0.48,
					Math.min(boden, kamm + spitze * 1.15)
				);
				berg.quadraticCurveTo(
					kante + spitze * 0.56,
					boden - (boden - kamm) * 0.15,
					kante + spitze * 0.9,
					boden
				);
			} else {
				berg.lineTo(kante, boden);
			}
			berg.lineTo(anfang, boden);
			berg.closePath();

			stift.save();
			stift.beginPath();
			stift.rect(ab, 0, breite - ab, hoehe);
			stift.clip();
			stift.clearRect(ab, 0, breite - ab, hoehe);
			stift.fillStyle = kaffee;
			stift.fill(berg);
			stift.clip(berg);
			stift.strokeStyle = crema;
			stift.lineWidth = Math.min(2 * einheit, (boden - kamm) / 2);
			stift.lineJoin = 'round';
			stift.stroke(haut);
			stift.restore();
			return kamm;
		}
	};
}
