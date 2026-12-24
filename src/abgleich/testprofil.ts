import { randomBytes } from 'node:crypto';
import type { Sollprofil } from '../lib/server/maschine/profil.ts';

export function testprofilBauen(): { angelegt: Sollprofil; geaendert: Sollprofil } {
	const angelegt = {
		title: `Bohnzo Abgleich ${randomBytes(4).toString('hex')}`,
		notes: 'Testprofil, wird gleich wieder geloescht',
		dose: 17,
		ratio: 2,
		temperature: 92,
		grindSize: 0,
		adaptive: false,
		decliningTemp: 'off',
		transition: 'smooth',
		preInfusionEnabled: true,
		preInfusionHoldPressure: 3,
		preInfusionFillFlowRate: 4.5,
		preInfusionDuration: 5,
		infusion: [
			{ duration: 10, pressure: 6 },
			{ duration: 15, pressure: 8.5 }
		],
		rampDownEnabled: true,
		rampDownEndPressure: 5,
		rampDownDuration: 4,
		folder: 'custom'
	};
	const geaendert = {
		...angelegt,
		notes: 'Testprofil, geaendert',
		dose: 18.5,
		ratio: 2.5,
		temperature: 90,
		preInfusionDuration: 8,
		infusion: [{ duration: 20, pressure: 9 }],
		rampDownEndPressure: 4
	};
	return { angelegt, geaendert };
}
