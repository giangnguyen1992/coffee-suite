import { z } from 'zod';
import type { Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { SHOTWERTE } from '#lib/shotwerte.ts';
import { datenbank } from '../datenbank';
import { begruendungSchema, istZuLang } from './begruendung';
import { letzteAenderung, mitAbstand } from './grundwert';
import { bohneVerlangen, offenePackung } from './packung';
import { gespeicherteLesen } from './rezeptversion';
import { stehenderTippVonClaude } from './tippfindung';
import { offenenBeenden, vorschlagSpeichern } from './vorschlag';
import type { Getraenk } from './werte';

const strichSchema = z.number();

export interface Betroffenes {
	kuerzel: string;
	getraenk: Getraenk;
	von: number;
	auf: number;
}

export type Mitrueckergebnis =
	| { ergebnis: 'gespeichert'; betroffene: Betroffenes[] }
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] }
	| { ergebnis: 'kein-mahlgrad' | 'begruendung-zu-lang' };

export function eingestelltePackung(bohneId: number) {
	const packungId = offenePackung(bohneId);
	const letzte = packungId === null ? null : letzteAenderung(packungId);
	return letzte && { packungId: letzte.packungId, grundwert: letzte.auf };
}

export function mitrueckenVorschlagen({
	bohneId,
	jetzt,
	...eingabe
}: {
	bohneId: number;
	striche: number;
	begruendung: string;
	jetzt: Date;
}): Mitrueckergebnis {
	const striche = strichSchema.parse(eingabe.striche);
	const begruendung = begruendungSchema.parse(eingabe.begruendung);
	if (istZuLang(begruendung)) return { ergebnis: 'begruendung-zu-lang' };
	return datenbank()
		.transaction((): Mitrueckergebnis => {
			bohneVerlangen(bohneId);
			const packung = eingestelltePackung(bohneId);
			if (!packung) return { ergebnis: 'kein-mahlgrad' };
			const { packungId, grundwert } = packung;
			const beste = gespeicherteLesen('bohne_id = ? AND istBeste', bohneId);
			const wartende = beste.flatMap((eine) => stehenderTippVonClaude(eine)?.mahlgrad ?? []);
			const mahlgrade = beste.map((eine) => mitAbstand(grundwert, eine.mahlgradAbstand));
			const verstoss = strichePruefen(striche, [...mahlgrade, ...wartende]);
			if (verstoss) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse: [verstoss] };

			offenenBeenden(packungId, 'erledigt');
			vorschlagSpeichern({ packungId, striche, herkunft: 'claude', begruendung, jetzt });
			const betroffene = beste.map(({ kuerzel, getraenk, mahlgradAbstand }) => {
				const von = mitAbstand(grundwert, mahlgradAbstand);
				return { kuerzel, getraenk, von, auf: mitAbstand(von, striche) };
			});
			return { ergebnis: 'gespeichert', betroffene };
		})
		.immediate();
}

function strichePruefen(striche: number, mahlgrade: number[]): Grenzverstoss | null {
	const { schritt, ...grenzen } = SHOTWERTE.mahlgrad;
	const von = mitAbstand(grenzen.von, -Math.min(...mahlgrade));
	const bis = mitAbstand(grenzen.bis, -Math.max(...mahlgrade));
	const istErlaubt =
		striche !== 0 && striche >= von && striche <= bis && Number.isInteger(striche / schritt);
	return istErlaubt ? null : { feld: 'striche', wert: striche, von, bis, schritt };
}
