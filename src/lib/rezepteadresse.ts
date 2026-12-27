import type { Getraenk } from './server/rezeptbuch/index.ts';

export function rezepteadresse({
	kuerzel,
	getraenk,
	bohneId
}: {
	kuerzel: string;
	getraenk?: Getraenk;
	bohneId?: number;
}): string {
	const suche = new URLSearchParams({ person: kuerzel });
	if (getraenk) suche.set('getraenk', getraenk);
	if (bohneId !== undefined) suche.set('bohne', String(bohneId));
	return `/rezepte?${suche}`;
}
