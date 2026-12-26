const MOMENTE = ['album', 'weltkarte'] as const;

export type Moment = (typeof MOMENTE)[number];
type Merkliste = Moment | `lieblingsecke:${string}`;

const KRONE = 'bohnzo:krone';
const PAUSE_NACH_DER_KRONE = 10 * 60 * 1000;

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

export function neueLieblingsecken(kuerzel: string, ecken: number[][]): number[][] {
	try {
		const gesehene = lesen(`lieblingsecke:${kuerzel}`) ?? [];
		const istBekannt = (ecke: number[]) => ecke.some((id) => gesehene.includes(String(id)));
		const bekannte = ecken.filter(istBekannt);
		if (bekannte.length > 0) lieblingseckenEintragen(kuerzel, bekannte);
		return kroneFlogGerade() ? [] : ecken.filter((ecke) => !istBekannt(ecke));
	} catch {
		return [];
	}
}

export function lieblingseckenEintragen(kuerzel: string, ecken: number[][]): boolean {
	try {
		const liste = `lieblingsecke:${kuerzel}` as const;
		schreiben(liste, [...(lesen(liste) ?? []), ...ecken.flat().map(String)]);
		return true;
	} catch {
		return false;
	}
}

export function kroneMerken(): void {
	try {
		localStorage.setItem(KRONE, String(Date.now()));
	} catch {
		return;
	}
}

function kroneFlogGerade(): boolean {
	const her = Date.now() - Number(localStorage.getItem(KRONE) ?? -Infinity);
	return her >= 0 && her < PAUSE_NACH_DER_KRONE;
}

const schluessel = (liste: Merkliste) => `bohnzo:gesehen:${liste}`;

function lesen(moment: Merkliste): string[] | undefined {
	const liste = entziffern(localStorage.getItem(schluessel(moment)));
	if (!Array.isArray(liste)) return;
	return liste.every((kennung) => typeof kennung === 'string') ? liste : undefined;
}

function schreiben(moment: Merkliste, kennungen: string[]): void {
	localStorage.setItem(schluessel(moment), JSON.stringify([...new Set(kennungen)]));
}

export function entziffern(text: string | null): unknown {
	try {
		return JSON.parse(text ?? 'null');
	} catch {
		return null;
	}
}
