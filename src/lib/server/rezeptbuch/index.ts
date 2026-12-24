import { offeneBestellungen } from './bestellung';
import { offeneDuelle } from './duell';
import { personenLesen } from './person';

export { bestellen, bestellungBeenden, type Bestellergebnis, type Bestellung } from './bestellung';
export { besteWaehlen } from './beste';
export {
	duell,
	duelle,
	duellurteilSchema,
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
export { packungLeer, packungOeffnen, packungSpeichern } from './packung';
export { hatShots, packungenLoeschen } from './packungenLoeschen';
export { figurSchema, figurWaehlen } from './person';
export { rezept } from './rezept';
export { rezeptversion, rezeptversionen } from './rezeptversion';
export { shot, shotAendern, shotSchema, verlauf, type Eintrag, type Shot } from './shot';
export { shotEintragen, type Shotergebnis } from './shotEintragen';
export {
	druckverlaufSchema,
	getraenkSchema,
	jaNein,
	jsonAusText,
	quelleSchema,
	roestdatumSchema,
	roestgradSchema,
	zeitpunktAusText,
	type Druckverlauf,
	type Getraenk,
	type Quelle,
	type Roestgrad
} from './werte';

export type Person = ReturnType<typeof ueberblick>[number];

export function ueberblick(jetzt = new Date()) {
	const offene = offeneBestellungen(jetzt);
	const wartende = offeneDuelle(jetzt);
	return personenLesen().map((person) => ({
		...person,
		bestellungen: offene.filter(({ kuerzel }) => kuerzel === person.kuerzel),
		duelle: wartende.filter(({ kuerzel }) => kuerzel === person.kuerzel)
	}));
}
