export const PASTELLFARBEN = [
	{ pastellfarbe: 'himmel', name: 'Himmel' },
	{ pastellfarbe: 'pfirsich', name: 'Pfirsich' },
	{ pastellfarbe: 'rosa', name: 'Rosa' },
	{ pastellfarbe: 'flieder', name: 'Flieder' },
	{ pastellfarbe: 'wiese', name: 'Wiese' },
	{ pastellfarbe: 'vanille', name: 'Vanille' },
	{ pastellfarbe: 'minze', name: 'Minze' },
	{ pastellfarbe: 'koralle', name: 'Koralle' }
] as const;

export type Pastellfarbe = (typeof PASTELLFARBEN)[number]['pastellfarbe'];
