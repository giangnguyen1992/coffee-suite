import { offeneBestellungen } from './bestellung';
import { personenLesen } from './person';

export { bestellen, bestellungBeenden, type Bestellergebnis, type Bestellung } from './bestellung';
export { besteWaehlen } from './beste';
export { dosisAendern, type Dosisergebnis } from './dosis';
export {
	mahlgradEintragen,
	mahlgradZurueck,
	mitrueckenBeantworten,
	type Mahlgradergebnis
} from './mahlgrad';
export { packungOeffnen, packungSpeichern } from './packung';
export { figurSchema, figurWaehlen } from './person';
export { rezept } from './rezept';
export { rezeptversion, rezeptversionen } from './rezeptversion';
export { shot, shotAendern, shotSchema, verlauf, type Eintrag, type Shot } from './shot';
export { shotEintragen, type Shotergebnis } from './shotEintragen';
export {
	druckverlaufSchema,
	getraenkSchema,
	roestdatumSchema,
	roestgradSchema,
	type Druckverlauf,
	type Getraenk,
	type Roestgrad
} from './werte';

export type Person = ReturnType<typeof ueberblick>[number];

export function ueberblick(jetzt = new Date()) {
	const offene = offeneBestellungen(jetzt);
	return personenLesen().map((person) => ({
		...person,
		bestellungen: offene.filter(({ kuerzel }) => kuerzel === person.kuerzel)
	}));
}
