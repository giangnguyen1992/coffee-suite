const MOMENTE = ['album', 'weltkarte'] as const;

export type Moment = (typeof MOMENTE)[number];

export function gesehenAbgleichen(moment: Moment, vorhandene: string[]): string[] {
	try {
		for (const einer of MOMENTE) schreiben(einer, lesen(einer) ?? vorhandene);
		const gesehene = lesen(moment) ?? vorhandene;
		return vorhandene.filter((kennung) => !gesehene.includes(kennung));
	} catch {
		return [];
	}
}

export function alsGesehenEintragen(moment: Moment, kennung: string): boolean {
	try {
		const gesehene = lesen(moment);
		if (!gesehene || gesehene.includes(kennung)) return false;
		schreiben(moment, [...gesehene, kennung]);
		return true;
	} catch {
		return false;
	}
}

const schluessel = (moment: Moment) => `bohnzo:gesehen:${moment}`;

function lesen(moment: Moment): string[] | undefined {
	const liste = entziffern(localStorage.getItem(schluessel(moment)));
	if (!Array.isArray(liste)) return;
	return liste.every((kennung) => typeof kennung === 'string') ? liste : undefined;
}

function schreiben(moment: Moment, kennungen: string[]): void {
	localStorage.setItem(schluessel(moment), JSON.stringify([...new Set(kennungen)]));
}

export function entziffern(text: string | null): unknown {
	try {
		return JSON.parse(text ?? 'null');
	} catch {
		return null;
	}
}
