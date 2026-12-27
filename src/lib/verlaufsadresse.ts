export type Verlaufsquelle = 'claude';

export function quelleAus(suche: Pick<URLSearchParams, 'get'>): Verlaufsquelle | undefined {
	return suche.get('von') === 'claude' ? 'claude' : undefined;
}

export function verlaufsadresse({
	von,
	kuerzel,
	bohneId,
	shotId
}: {
	von?: Verlaufsquelle;
	kuerzel?: string;
	bohneId?: number;
	shotId?: string;
}): string {
	const suche = new URLSearchParams();
	if (von !== undefined) suche.set('von', von);
	else if (kuerzel !== undefined) suche.set('person', kuerzel);
	if (bohneId !== undefined) suche.set('bohne', String(bohneId));
	const pfad = shotId === undefined ? '/verlauf' : `/verlauf/${shotId}`;
	return suche.size === 0 ? pfad : `${pfad}?${suche}`;
}
