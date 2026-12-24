export const FIGUREN = [
	{ figur: 'bohne', name: 'Bohne' },
	{ figur: 'tropfen', name: 'Milchtropfen' },
	{ figur: 'wuerfel', name: 'Zuckerwürfel' },
	{ figur: 'tasse', name: 'Tasse' },
	{ figur: 'kaennchen', name: 'Milchkännchen' },
	{ figur: 'siebtraeger', name: 'Siebträger' },
	{ figur: 'mokka', name: 'Mokkakanne' },
	{ figur: 'croissant', name: 'Croissant' },
	{ figur: 'becher', name: 'Pappbecher' },
	{ figur: 'keks', name: 'Keks' }
] as const;

export type Figur = (typeof FIGUREN)[number]['figur'];

export const STIMMUNGEN = ['wartet', 'laeuft', 'fragt', 'sieg', 'pech', 'schlaeft'] as const;

export type Stimmung = (typeof STIMMUNGEN)[number];
