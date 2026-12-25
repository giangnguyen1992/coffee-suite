export function verlaufsadresse(kuerzel: string | undefined, shotId?: string): string {
	const pfad = shotId === undefined ? '/verlauf' : `/verlauf/${shotId}`;
	return kuerzel === undefined ? pfad : `${pfad}?person=${kuerzel}`;
}
