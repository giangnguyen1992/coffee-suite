export type PressureCurve = {
	preinfusion: { duration: number; pressure: number; flow: number } | null;
	stages: { pressure: number; duration: number }[];
	decline: { duration: number; pressure: number } | null;
};

type StoredPressureCurve = {
	vorbruehen: { dauer: number; druck: number; durchfluss: number } | null;
	stufen: { druck: number; dauer: number }[];
	abfall: { dauer: number; druck: number } | null;
};

export function pressureCurveFromStored({
	vorbruehen,
	stufen,
	abfall
}: StoredPressureCurve): PressureCurve {
	return {
		preinfusion: vorbruehen && {
			duration: vorbruehen.dauer,
			pressure: vorbruehen.druck,
			flow: vorbruehen.durchfluss
		},
		stages: stufen.map(({ druck, dauer }) => ({ pressure: druck, duration: dauer })),
		decline: abfall && { duration: abfall.dauer, pressure: abfall.druck }
	};
}

export function pressureCurveToStored({
	preinfusion,
	stages,
	decline
}: PressureCurve): StoredPressureCurve {
	return {
		vorbruehen: preinfusion && {
			dauer: preinfusion.duration,
			druck: preinfusion.pressure,
			durchfluss: preinfusion.flow
		},
		stufen: stages.map(({ pressure, duration }) => ({ druck: pressure, dauer: duration })),
		abfall: decline && { dauer: decline.duration, druck: decline.pressure }
	};
}
