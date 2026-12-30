import type { Stimmung } from '#lib/figuren.ts';

const FEDERN = [
	{ transform: 'none' },
	{ transform: 'scale(1.06, 0.91)', offset: 0.26 },
	{ transform: 'scale(0.95, 1.07)', offset: 0.6 },
	{ transform: 'scale(1.02, 0.98)', offset: 0.82 },
	{ transform: 'none' }
];

const EINSACKEN = [
	{ transform: 'none', offset: 0.15 },
	{ transform: 'scale(1.03, 0.95)', offset: 0.45 },
	{ transform: 'scale(0.99, 1.02)', offset: 0.6 },
	{ transform: 'scale(1.05, 0.92)', offset: 0.9 },
	{ transform: 'none' }
];

// Die Haltung gleitet per CSS in die neue Stimmung. Dazu federt der ganze Körper einmal nach.
export function federn(bild: SVGSVGElement, nach: Stimmung): void {
	const feder = bild.querySelector('.feder');
	if (nach === 'schlaeft') feder?.animate(EINSACKEN, { duration: 1700, easing: 'ease-out' });
	else feder?.animate(FEDERN, { duration: 420, easing: 'ease-out' });
}

// Eine Figur, die neu auf der Seite steht, nimmt erst die alte Stimmung an und gleitet von dort in ihre eigene.
export function stimmungUebernehmen(bild: SVGSVGElement, von: Stimmung): void {
	const nach = bild.dataset.stimmung;
	if (nach === undefined || nach === von) return;
	bild.dataset.stimmung = von;
	bild.getBoundingClientRect();
	bild.dataset.stimmung = nach;
}
