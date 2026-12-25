import { rezept, rezeptversion, ueberblick, verlauf, type Getraenk } from '../rezeptbuch';

export type Startquelle =
	| { art: 'eigenes-milchgetraenk'; getraenk: Getraenk }
	| { art: 'andere-person'; name: string }
	| { art: 'startvorschlag' | 'tabelle' };

type Bestellte = NonNullable<ReturnType<typeof rezeptversion>>;

export function startquelle(bestellte: Bestellte, jetzt: Date): Startquelle | null {
	if (bestellte.nummer !== 1) return null;
	const { herkunft, startRezeptversionId, vergleichsShot } = rezept(bestellte, jetzt) ?? {};
	if (vergleichsShot || hatGueltigenShot(bestellte)) return null;
	const vorlage = startRezeptversionId ? rezeptversion(startRezeptversionId) : null;
	switch (herkunft) {
		case 'eigenes-milchgetraenk':
			return vorlage && { art: herkunft, getraenk: vorlage.getraenk };
		case 'andere-person': {
			const andere = ueberblick(jetzt).find(({ kuerzel }) => kuerzel === vorlage?.kuerzel);
			return andere ? { art: herkunft, name: andere.name } : null;
		}
		case 'startvorschlag':
		case 'tabelle':
			return { art: herkunft };
		case undefined:
			return null;
		default:
			return herkunft satisfies never;
	}
}

function hatGueltigenShot({ kuerzel, bohneId, getraenk }: Bestellte): boolean {
	return verlauf().some(
		(shot) =>
			shot.kuerzel === kuerzel &&
			shot.bohneId === bohneId &&
			shot.getraenk === getraenk &&
			!shot.verunglueckt &&
			!shot.nurVerlauf
	);
}
