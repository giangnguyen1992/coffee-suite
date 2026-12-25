export const BEISPIELSTAENDE = [
	{
		stand: 'leer',
		name: 'Leer',
		heute: 'Giang und Helena, beide ohne Figur.',
		spaeter: 'Nichts, hier bleibt es leer.'
	},
	{
		stand: 'alltag',
		name: 'Alltag',
		heute: 'Giang ist die Bohne, Helena der Milchtropfen.',
		spaeter: 'Eine offene Bohne, rund 30 Shots und ein offenes Duell.'
	},
	{
		stand: 'neue-packung',
		name: 'Neue Packung',
		heute:
			'Giang ist die Bohne, Helena der Milchtropfen. Von Nordlicht ist eine neue Packung offen, ' +
			'noch nicht eingemahlen: Sie steht wieder auf 21, die vorige war zuletzt bei 20. ' +
			'Giangs jüngster Flat White hat eine Kurve. Kiruna liegt im Schrank.',
		spaeter: 'Mitrücken steht an.'
	},
	{
		stand: 'claude-war-da',
		name: 'Claude war da',
		heute: 'Giang ist die Bohne, Helena der Milchtropfen.',
		spaeter: 'Ein Tipp und ein Startvorschlag, die warten.'
	},
	{
		stand: 'volles-regal',
		name: 'Volles Regal',
		heute:
			'Giang ist die Bohne, Helena der Milchtropfen. Im Regal stehen 20 Bohnen: ' +
			'zwei offen, acht im Schrank, zehn schon getrunken. Nordlicht, Kiruna und Leuchtturm ' +
			'haben ein Foto.',
		spaeter: 'Nichts, das Regal ist voll.'
	},
	{
		stand: 'zeugnisse',
		name: 'Zeugnisse',
		heute: 'Giang ist die Bohne, Helena der Milchtropfen.',
		spaeter: 'Zehn Bohnen mit Zeugnissen.'
	}
] as const;

export type Beispielstand = (typeof BEISPIELSTAENDE)[number]['stand'];
