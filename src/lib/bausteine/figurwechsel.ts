import type { Stimmung } from '#lib/figuren.ts';

export interface Wechsel {
	von: Stimmung;
	nach: Stimmung;
	lage: DOMMatrix;
}

const AUGENBLINZELN = [
	{ transform: 'scaleY(1)' },
	{ transform: 'scaleY(1)', offset: 0.3 },
	{ transform: 'scaleY(0)' }
];

const AUGENZUFALLEN = [
	{ transform: 'scaleY(0.7)', offset: 0.4 },
	{ transform: 'scaleY(0.25)', offset: 0.58 },
	{ transform: 'scaleY(1)', offset: 0.92 },
	{ transform: 'scaleY(1)' }
];

const ARMEHOCH = [
	{ transform: 'scale(0.6, 0)' },
	{ transform: 'scale(0.6, 0)', offset: 0.2 },
	{ transform: 'scale(1, 1.15)', offset: 0.65 },
	{ transform: 'none' }
];

const PERLEKOMMT = [{ transform: 'translateY(-14px) scale(0)' }, { transform: 'none' }];

const EINSACKEN = [
	{ transform: 'none', offset: 0.15 },
	{ transform: 'scale(1.03, 0.95)', offset: 0.45 },
	{ transform: 'scale(0.99, 1.02)', offset: 0.6 },
	{ transform: 'scale(1.05, 0.92)', offset: 0.9 },
	{ transform: 'none' }
];

export function lageLesen(bild: SVGSVGElement): DOMMatrix {
	return teile(bild, '.feder, .haltung').reduce(
		(lage, teil) => lage.multiply(transformLesen(teil)),
		new DOMMatrix()
	);
}

export function wechselSpielen(bild: SVGSVGElement, { von, nach, lage }: Wechsel): Animation[] {
	const spielen = (ziel: string, bilder: Keyframe[], optionen: KeyframeAnimationOptions) =>
		teile(bild, ziel).map((teil) => teil.animate(bilder, { easing: 'ease-out', ...optionen }));
	const neueHaltung = teile(bild, '.haltung').map(transformLesen)[0];
	const anfang = { transform: String(lage.multiply(neueHaltung?.inverse())) };

	if (nach === 'schlaeft') {
		return [
			...spielen('.feder', [anfang, ...EINSACKEN], { duration: 1700 }),
			...spielen('.wach', [{ opacity: 1 }, { opacity: 1 }], { duration: 1300 }),
			...spielen('.traum', [{ opacity: 0 }, { opacity: 0 }], { duration: 1300 }),
			...spielen('.lid', AUGENZUFALLEN, {
				duration: 1300,
				easing: 'ease-in-out',
				fill: 'forwards'
			})
		];
	}

	const wachtAuf = von === 'schlaeft';
	const duration = wachtAuf ? 640 : 420;
	const federn = [
		anfang,
		{ transform: wachtAuf ? 'scale(1.06, 0.9)' : 'scale(1.12, 0.83)', offset: 0.26 },
		{ transform: wachtAuf ? 'scale(0.93, 1.1)' : 'scale(0.94, 1.08)', offset: 0.6 },
		{ transform: 'scale(1.02, 0.98)', offset: 0.82 },
		{ transform: 'none' }
	];
	return [
		...spielen('.feder', federn, { duration }),
		...spielen('.lid', AUGENBLINZELN, { duration: duration * 0.85 }),
		...spielen('.arm', ARMEHOCH, { duration }),
		...spielen('.perle', PERLEKOMMT, { duration: 300, delay: 160, fill: 'backwards' })
	];
}

function teile(bild: SVGSVGElement, auswahl: string): Element[] {
	return [...bild.querySelectorAll(auswahl)];
}

function transformLesen(element: Element): DOMMatrix {
	return new DOMMatrix(getComputedStyle(element).transform);
}
