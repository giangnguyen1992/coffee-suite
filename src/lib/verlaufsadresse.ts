export function verlaufsadresse({
	kuerzel,
	bohneId,
	shotId
}: {
	kuerzel?: string;
	bohneId?: number;
	shotId?: string;
}): string {
	const suche = new URLSearchParams();
	if (kuerzel !== undefined) suche.set('person', kuerzel);
	if (bohneId !== undefined) suche.set('bohne', String(bohneId));
	const pfad = shotId === undefined ? '/verlauf' : `/verlauf/${shotId}`;
	return suche.size === 0 ? pfad : `${pfad}?${suche}`;
}
