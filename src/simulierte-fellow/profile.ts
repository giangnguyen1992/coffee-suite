import { z } from 'zod';

const druck = z.number().min(1).max(9);
const dauer = z.number().min(1).max(120);

export const profilSchema = z.object({
	title: z.string().max(50),
	notes: z.string().max(5000),
	grindSize: z.number().min(0).max(10),
	dose: z.number().min(6).max(30),
	ratio: z.number().min(1).max(5),
	temperature: z.number().min(50).max(94),
	adaptive: z.boolean(),
	decliningTemp: z.enum(['on', 'off']),
	transition: z.enum(['smooth', 'fast']),
	preInfusionEnabled: z.boolean(),
	preInfusionHoldPressure: druck.int(),
	preInfusionFillFlowRate: z.number().min(1).max(6.5),
	preInfusionDuration: dauer,
	infusion: z
		.array(z.object({ duration: dauer, pressure: druck }))
		.refine(({ length }) => length >= 1 && length <= 10, 'must contain 1 to 10 elements'),
	rampDownEnabled: z.boolean(),
	rampDownEndPressure: druck.nullable(),
	rampDownDuration: dauer.nullable(),
	folder: z.string()
});

export type Felder = Record<string, unknown>;

export const GRUNDPROFIL = {
	notes: 'Ab Werk',
	grindSize: 0,
	dose: 18,
	ratio: 2,
	temperature: 92,
	adaptive: false,
	decliningTemp: 'off',
	transition: 'smooth',
	preInfusionEnabled: true,
	preInfusionHoldPressure: 3,
	preInfusionFillFlowRate: 4.5,
	preInfusionDuration: 5,
	infusion: [{ duration: 25, pressure: 9 }],
	rampDownEnabled: false,
	rampDownEndPressure: null,
	rampDownDuration: null
} satisfies Felder;

export function anfangsprofile(settingsVersion: number): [id: string, felder: Felder][] {
	const reihe = (art: string, anzahl: number, felder: (nummer: number) => Felder) =>
		Array.from({ length: anzahl }, (_, index): [string, Felder] => [
			`${art}-${index + 1}`,
			{ ...GRUNDPROFIL, isDefaultProfile: false, settingsVersion, ...felder(index + 1) }
		]);
	return [
		...reihe('werk', 7, (nummer) => ({
			title: `Werksprofil ${nummer}`,
			isDefaultProfile: true,
			folder: 'Fellow'
		})),
		...reihe('drop', 9, (nummer) => ({
			title: `Drop ${nummer}`,
			notes: nummer === 1 ? null : 'Von Fellow Drops',
			adaptive: true,
			folder: 'Drops'
		})),
		...reihe('fremd', 1, () => ({ title: 'G Milchgetraenk', folder: 'custom' })),
		['fremd-2', { title: 'Ohne alles', notes: null, dose: 18, folder: 'custom' }]
	];
}
