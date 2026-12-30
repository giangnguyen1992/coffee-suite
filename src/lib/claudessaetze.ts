import { KAUFURTEILE, stelleInWorten } from './geschmackssaetze.ts';
import { GEZOGEN_ALS } from './getraenke.ts';
import { versionstitel } from './rezeptsaetze.ts';
import type { Claudeeintrag } from './server/verlaufsstand.ts';

type Art<Gesuchte extends Claudeeintrag['art']> = Extract<Claudeeintrag, { art: Gesuchte }>;

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

const URTEILE: Record<Art<'duell'>['urteil'], string> = {
	besser: 'Besser als der Vergleich',
	gleich: 'Gleich gut',
	schlechter: 'Schlechter als der Vergleich',
	'weiss-nicht-mehr': 'Weiß nicht mehr'
};

export function claudesworte(eintrag: Claudeeintrag): {
	titel: string;
	text?: string;
	begruendung?: string | null;
	href: string;
} {
	switch (eintrag.art) {
		case 'rezeptversion': {
			const { id, getraenk, nummer, herkunft, begruendung } = eintrag;
			const startquelle = herkunft === 'startvorschlag' ? { art: herkunft } : null;
			return {
				titel: `Rezept: ${GEZOGEN_ALS[getraenk]}, Version\u00a0${nummer}`,
				text: versionstitel({ ...eintrag, startquelle }),
				begruendung,
				href: `/rezepte/${id}`
			};
		}
		case 'duell':
			return {
				titel: `Duell: ${GEZOGEN_ALS[eintrag.gezogenAls]}, Version\u00a0${eintrag.nummer}`,
				text: URTEILE[eintrag.urteil],
				href: `/rezepte/${eintrag.rezeptversionId}`
			};
		case 'mahlgrad':
			return {
				titel: 'Mahlgrad',
				text:
					eintrag.striche === null
						? 'Der erste für diese Packung'
						: `Alle Rezepte ${strichsatz(eintrag.striche)}`,
				href: bohnenadresse(eintrag)
			};
		case 'vorschlag':
			return {
				titel: 'Vorschlag zum Mahlgrad',
				text: `Alle Rezepte ${strichsatz(eintrag.striche)}, ${eintrag.zustand}`,
				begruendung: eintrag.begruendung,
				href: bohnenadresse(eintrag)
			};
		case 'zeugnis': {
			const { position: stelle, rebuyVerdict: kaufurteil, bagId: packungId, kuerzel } = eintrag;
			const worte = [stelle && stelleInWorten(stelle), kaufurteil && KAUFURTEILE[kaufurteil]];
			return {
				titel: 'Zeugnis',
				text: worte.filter(Boolean).join('. '),
				href: `/zeugnis/${packungId}?person=${kuerzel}`
			};
		}
		case 'bohne':
			return { titel: 'Neue Bohne', href: bohnenadresse(eintrag) };
		default:
			return eintrag satisfies never;
	}
}

function bohnenadresse({ bohneId }: Pick<Claudeeintrag, 'bohneId'>): string {
	return `/bohnen#bohne-${bohneId}`;
}

function strichsatz(striche: number): string {
	const anzahl = Math.abs(striche);
	const worte: Record<number, string> = { 0.5: 'einen halben Strich', 1: 'einen Strich' };
	return `${worte[anzahl] ?? `${zahlen.format(anzahl)} Striche`} ${striche < 0 ? 'feiner' : 'gröber'}`;
}
