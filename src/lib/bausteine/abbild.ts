export type Richtung = 'vor' | 'zurueck';
export type Abbild = { element: HTMLElement; flug: Animation };

const DAUER = 300;
const NEBENEINANDER = '(width >= 1000px)';
const KEINE_EIGENSCHAFT = ['offset', 'computedOffset', 'easing', 'composite'];
const FLUG: Record<Richtung, Keyframe[]> = {
	vor: [
		{ transform: 'none', easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' },
		{
			transform: 'translateX(4%) rotate(2deg)',
			offset: 0.28,
			easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)'
		},
		{ transform: 'translateX(-110%) rotate(-14deg)' }
	],
	zurueck: [
		{ transform: 'none', easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' },
		{ transform: 'translateY(-5%)', offset: 0.3, easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)' },
		{ transform: 'translateY(105%)' }
	]
};

export function seiteKopieren(seite: HTMLElement) {
	const kopie = kopieVon(seite);
	const echte = [seite, ...seite.querySelectorAll('*')];
	const kopierte = [kopie, ...kopie.querySelectorAll<HTMLElement | SVGElement>('*')];
	const doppel = new Map(echte.map((element, stelle) => [element, kopierte[stelle]]));
	const gerollte = echte.flatMap((element) => {
		const { scrollLeft: left, scrollTop: top } = element;
		const doppelter = doppel.get(element);
		return doppelter && (left || top) ? [{ doppelter, left, top }] : [];
	});
	const spalte = matchMedia(NEBENEINANDER).matches ? seite.querySelector('[data-spalte]') : null;
	const spaltenplatz = spalte?.getBoundingClientRect();
	const { top: seitenanfang, width: seitenbreite } = seite.getBoundingClientRect();

	bewegungenAnhalten(seite, doppel);
	for (const dialog of seite.querySelectorAll('dialog[open]')) {
		dialogNachstellen(dialog, doppel.get(dialog));
	}
	for (const auswahl of seite.querySelectorAll('select')) {
		const doppelter = doppel.get(auswahl);
		if (doppelter instanceof HTMLSelectElement) doppelter.selectedIndex = auswahl.selectedIndex;
	}
	for (const doppelter of kopierte) unauffindbarMachen(doppelter);
	for (const eintrag of seite.querySelectorAll('li'))
		verstecktesLeeren(eintrag, doppel.get(eintrag));

	return (flaeche: HTMLElement, richtung: Richtung): Abbild => {
		const rolle = schicht('rolle');
		const blatt = schicht('blatt', rolle);
		const element = schicht('abbild', blatt);
		const doppelteSpalte = spalte?.isConnected ? doppel.get(spalte) : undefined;
		if (doppelteSpalte && spaltenplatz) {
			const { left, top, width } = spaltenplatz;
			Object.assign(element.style, { left: `${left}px`, top: `${top}px`, width: `${width}px` });
			doppelteSpalte.style.position = 'relative';
			doppelteSpalte.style.top = '0';
		} else {
			element.style.width = `${seitenbreite}px`;
		}
		rolle.append(doppelteSpalte ?? kopie);
		flaeche.prepend(element);
		try {
			rolle.scrollTop = doppelteSpalte ? 0 : -seitenanfang;
			for (const { doppelter, left, top } of gerollte) doppelter.scrollTo({ left, top });
			const flug = blatt.animate(FLUG[richtung], { duration: DAUER, fill: 'forwards' });
			return { element, flug };
		} catch (fehler) {
			element.remove();
			throw fehler;
		}
	};
}

type Doppel = HTMLElement | SVGElement | undefined;

function kopieVon(seite: HTMLElement): HTMLElement {
	const kopie = seite.cloneNode(true);
	if (!(kopie instanceof HTMLElement)) throw new Error('Die Seite lässt sich nicht kopieren');
	return kopie;
}

function schicht(klasse: string, inhalt?: HTMLElement): HTMLElement {
	const element = document.createElement('div');
	element.className = klasse;
	if (inhalt) element.append(inhalt);
	return element;
}

function bewegungenAnhalten(seite: HTMLElement, doppel: Map<Element, Doppel>): void {
	for (const { effect } of seite.getAnimations({ subtree: true })) {
		if (!(effect instanceof KeyframeEffect) || !effect.target || effect.pseudoElement) continue;
		const stil = getComputedStyle(effect.target);
		const doppelter = doppel.get(effect.target);
		for (const angabe of new Set(effect.getKeyframes().flatMap((bild) => Object.keys(bild)))) {
			if (KEINE_EIGENSCHAFT.includes(angabe)) continue;
			const eigenschaft = angabe.replace(/[A-Z]/g, (gross) => `-${gross.toLowerCase()}`);
			doppelter?.style.setProperty(eigenschaft, stil.getPropertyValue(eigenschaft));
		}
	}
}

function dialogNachstellen(dialog: Element, doppelter: Doppel): void {
	const { display, top, left, margin, width, height } = getComputedStyle(dialog);
	const { backgroundColor: schleier } = getComputedStyle(dialog, '::backdrop');
	doppelter?.removeAttribute('open');
	Object.assign(doppelter?.style ?? {}, {
		display,
		margin,
		width,
		height,
		position: 'fixed',
		zIndex: '1',
		inset: `${top} auto auto ${left}`,
		maxWidth: 'none',
		maxHeight: 'none',
		overflow: 'auto',
		boxShadow: `0 0 0 100vmax ${schleier}`
	});
}

function verstecktesLeeren(eintrag: HTMLElement, doppelter: Doppel): void {
	const { top, bottom, width, height } = eintrag.getBoundingClientRect();
	if (bottom > 0 && top < innerHeight) return;
	doppelter?.replaceChildren();
	Object.assign(doppelter?.style ?? {}, { width: `${width}px`, height: `${height}px` });
}

function unauffindbarMachen(doppelter: HTMLElement | SVGElement): void {
	if (doppelter instanceof HTMLElement) doppelter.removeAttribute('id');
	for (const name of Object.keys(doppelter.dataset)) delete doppelter.dataset[name];
}
