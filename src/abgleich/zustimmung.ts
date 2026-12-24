export interface Terminal {
	istTerminal: boolean;
	zeigen: (zeile: string) => void;
	fragen: (frage: string) => Promise<string>;
}

const ZUSTIMMUNG = 'echte Fellow';

const VORHABEN = `Der Abgleich spricht jetzt mit deiner echten Fellow. An der Maschine passiert das:
- Er legt ein Testprofil „Bohnzo Abgleich …“ an und ändert es.
- Er schaltet kurz darauf um und danach zurück auf das Profil, das jetzt aktiv ist.
- Er löscht das Testprofil wieder. Alle anderen Profile liest er nur.
Tippt währenddessen bitte kein Getränk an, und wechselt nichts am Display.`;

export function hindernisFinden(
	{ istTerminal }: Terminal,
	umgebung: Readonly<Record<string, string | undefined>>
): string | null {
	if (!istTerminal) return 'Ein- und Ausgabe sind kein Terminal.';
	const verraeter = Object.keys(umgebung).find(
		(name) =>
			umgebung[name] !== undefined && (/^(CI|CLAUDECODE)$/.test(name) || name.startsWith('CODEX_'))
	);
	return verraeter === undefined ? null : `Die Variable ${verraeter} ist gesetzt.`;
}

export async function zustimmen({ zeigen, fragen }: Terminal): Promise<boolean> {
	zeigen(VORHABEN);
	return (await fragen(`Tippe „${ZUSTIMMUNG}“, um zu beginnen: `)) === ZUSTIMMUNG;
}
