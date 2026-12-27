import { istErlaubterWert } from '#lib/shotwerte.ts';
import { datenbank } from '../datenbank';
import { duell, warumNochNichtProbieren } from './duell';
import { mitAbstand } from './grundwert';
import { ertragVon } from './mengenregel';
import { eingestelltePackung } from './mitruecken';
import { besteRezeptversion, rezeptversionLesen } from './rezeptversion';
import { shotVerlangen } from './shot';
import { versuchAbleiten } from './tipp';
import { wartenderVorschlag } from './tippfindung';
import { zeitBeurteilen } from './zeitregel';

export type Nochmal = NonNullable<ReturnType<typeof nochmalAngebot>>;

export type Nochmalergebnis =
	| { ergebnis: 'angenommen'; rezeptversionId: number; istProbierbar: boolean }
	| { ergebnis: 'ueberholt' };

export function nochmalAngebot(shotId: string, jetzt: Date) {
	const angebot = angebotLesen(shotId, jetzt);
	if (!angebot) return null;
	const { kennung, zeit, laufzeit, erwarteteLaufzeit, mahlgrad } = angebot;
	return { kennung, zeit, laufzeit, erwarteteLaufzeit, mahlgrad };
}

export function nochmalAnnehmen({
	shotId,
	kennung,
	jetzt
}: {
	shotId: string;
	kennung: string;
	jetzt: Date;
}): Nochmalergebnis {
	return datenbank()
		.transaction((): Nochmalergebnis => {
			const angebot = angebotLesen(shotId, jetzt);
			if (angebot?.kennung !== kennung) return { ergebnis: 'ueberholt' };
			const { versuch, packung, mahlgrad } = angebot;
			const mahlgradAbstand = mitAbstand(mahlgrad, -packung.grundwert);
			const { rezeptversionId } = versuchAbleiten(versuch, { mahlgradAbstand }, jetzt);
			const beste = besteRezeptversion(versuch.rezeptId);
			const istProbierbar = warumNochNichtProbieren(beste, packung.packungId, jetzt) === null;
			return { ergebnis: 'angenommen', rezeptversionId, istProbierbar };
		})
		.immediate();
}

function angebotLesen(shotId: string, jetzt: Date) {
	const seinDuell = duell(shotId, jetzt);
	const warNichtBesser = seinDuell?.urteil === 'gleich' || seinDuell?.urteil === 'schlechter';
	if (!warNichtBesser || seinDuell.zustand !== 'aenderbar') return null;
	const versuch = rezeptversionLesen(seinDuell.rezeptversionId);
	const { erwarteteLaufzeit: erwartete, istVersuch, bohneId } = versuch;
	const { ertrag, laufzeit, mahlgrad: gemahlen } = shotVerlangen(shotId);
	if (!istVersuch || erwartete === null || ertrag === null || laufzeit === null) return null;

	const ziel = ertragVon(versuch);
	const urteil = zeitBeurteilen({
		shot: { laufzeit, ertrag },
		uebliche: { laufzeit: erwartete, ertrag: ziel },
		eingemahlen: true
	});
	if (urteil.zeit !== 'zu-schnell' && urteil.zeit !== 'zu-langsam') return null;
	const mahlgrad = mitAbstand(gemahlen, urteil.striche);
	const packung = eingestelltePackung(bohneId);
	const wartender = wartenderVorschlag(versuch);
	const istNeuererDa = wartender !== null && wartender.id !== versuch.id;
	if (!packung || istNeuererDa || !istErlaubterWert('mahlgrad', mahlgrad)) return null;
	return {
		kennung: `nochmal-${shotId}-${mahlgrad}`,
		zeit: urteil.zeit,
		laufzeit,
		erwarteteLaufzeit: (erwartete * ertrag) / ziel,
		mahlgrad,
		versuch,
		packung
	};
}
