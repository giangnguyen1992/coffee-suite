import type { Grenzwert } from './messpunkte.ts';

export function stellenWaehlen(grenzwerte: Grenzwert[], argumente: string[]): Grenzwert[] {
	if (argumente.length === 0) return grenzwerte;
	const angabe = argumente.join(' ');
	const gesucht = angabe.toLowerCase();
	const passt = (name: string) => gesucht.trim() !== '' && name.toLowerCase().includes(gesucht);

	const gewaehlt = grenzwerte.flatMap((grenzwert): Grenzwert[] => {
		const [erste, ...weitere] = grenzwert.stellen.filter(({ gemessenAn }) =>
			passt(`${grenzwert.name}: ${gemessenAn}`)
		);
		return erste ? [{ ...grenzwert, stellen: [erste, ...weitere] }] : [];
	});
	if (gewaehlt.length > 0) return gewaehlt;
	const namen = grenzwerte.flatMap(({ name, stellen }) =>
		stellen.map(({ gemessenAn }) => `${name}: ${gemessenAn}`)
	);
	throw new Error(`Zu „${angabe}“ passt keine Stelle. Es gibt:\n${namen.join('\n')}`);
}
