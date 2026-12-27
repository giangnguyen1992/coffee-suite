import { offeneBestellungen } from './bestellung';
import { offeneDuelle } from './duell';
import { personenLesen } from './person';
import { reglerfragen } from './tipp';

export { bestellen, bestellungBeenden, type Bestellergebnis, type Bestellung } from './bestellung';
export { BEGRUENDUNG_HOECHSTENS, istZuLang } from './begruendung';
export { besteWaehlen } from './beste';
export { besteAufAnsage, type Bestenansageergebnis } from './besteAufAnsage';
export {
	duell,
	duelle,
	duellurteilSchema,
	gezeigterVergleich,
	kannEtwasAendern,
	urteilen,
	type Duell,
	type Urteilsergebnis
} from './duell';
export { dosisAendern, type Dosisergebnis } from './dosis';
export {
	mahlgradEintragen,
	mahlgradZurueck,
	mitrueckenBeantworten,
	type Mahlgradergebnis
} from './mahlgrad';
export { mahlgradAufAnsage, type Mahlgradansageergebnis } from './mahlgradAufAnsage';
export { mitrueckenVorschlagen, type Mitrueckergebnis } from './mitruecken';
export { mahlgradVonClaude } from './mahlgradVonClaude';
export { mahlgradWaehrend } from './mahlgradWaehrend';
export { mahlgradverlauf, type Mahlgradverlauf, type Packungsverlauf } from './mahlgradverlauf';
export { naechsteVersion } from './naechsteVersion';
export { ertragVon } from './mengenregel';
export {
	packungenVon,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	roestdatumBerichtigen
} from './packung';
export { hatShots, packungenLoeschen } from './packungenLoeschen';
export { figurSchema, figurWaehlen, personenLesen } from './person';
export { rezept, startherkunft } from './rezept';
export { rezeptversion, rezeptversionen } from './rezeptversion';
export { bleibtAussenVor } from './auffaellig';
export { eintraegeLesen, GUELTIG, shotSchema } from './shot';
export { nochmalAngebot, nochmalAnnehmen, type Nochmal, type Nochmalergebnis } from './nochmal';
export { nachfrageart } from './nachfrageart';
export type { Nachtrag } from './nachtrag';
export { shotAufAnsage, type Shotansageergebnis } from './shotAufAnsage';
export { shothinweis, shothinweise, type Shothinweis } from './shothinweis';
export { shotEintragen, type Shotergebnis } from './shotEintragen';
export {
	druckverlaufAngabeSchema,
	druckverlaufSchema,
	gespeichertesGetraenkSchema,
	getraenkSchema,
	jaNein,
	jsonAusText,
	quelleSchema,
	roestdatumSchema,
	roestgradSchema,
	zeitpunktAusText,
	type Druckverlauf,
	type GespeichertesGetraenk,
	type Getraenk,
	type Quelle,
	type Roestgrad
} from './werte';
export { HEUTIGES_GETRAENK, WEGGEFALLEN, wirdAngeboten } from './weggefallen';
export { neuesZielUebernehmen, type Zielergebnis } from './neuesZiel';
export { nimmtReglerAn, reglerSetzen } from './regler';
export {
	tippAblegen,
	tippAblehnen,
	tippAnnehmen,
	type Ablageergebnis,
	type Annahmeergebnis
} from './tipp';
export type { Entdecker, Tipp } from './tippfindung';
export { korrekturSchema, type Korrektur } from './korrektur';
export { shotAendern, type Shotaenderung } from './marken';
export { artVon, startwerte, type Art } from './startwerte';
export { vonClaude } from './vonClaude';
export { zaehlenLassen } from './zaehlenLassen';
export {
	aeltereShots,
	herausgenommene,
	shot,
	shotZuBestellung,
	verlauf,
	type Eintrag,
	type Shot,
	type Verlaufsfilter
} from './verlauf';

export type Person = ReturnType<typeof ueberblick>[number];

export function ueberblick(jetzt = new Date()) {
	const offene = offeneBestellungen(jetzt);
	const wartende = offeneDuelle(jetzt);
	const fragen = reglerfragen(jetzt);
	return personenLesen().map((person) => ({
		...person,
		bestellungen: offene.filter(({ kuerzel }) => kuerzel === person.kuerzel),
		duelle: wartende.filter(({ kuerzel }) => kuerzel === person.kuerzel),
		reglerfragen: fragen
			.filter(({ kuerzel }) => kuerzel === person.kuerzel)
			.map(({ shotId, bohneId, getraenk, zeitpunkt }) => ({ shotId, bohneId, getraenk, zeitpunkt }))
	}));
}

export { freiIn } from './fristen';
