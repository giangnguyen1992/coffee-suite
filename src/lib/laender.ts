export const ERDTEILE = ['Amerika', 'Afrika', 'Asien und Pazifik'] as const;

export const GROSSREGIONEN = [
	{ grossregion: 'mittelamerika', name: 'Mittelamerika' },
	{ grossregion: 'suedamerika', name: 'Südamerika' },
	{ grossregion: 'afrika', name: 'Afrika' },
	{ grossregion: 'asien-pazifik', name: 'Asien und Pazifik' }
] as const;

export type Grossregion = (typeof GROSSREGIONEN)[number]['grossregion'];

export interface Land {
	land: string;
	name: string;
	erdteil: (typeof ERDTEILE)[number] | null;
	grossregion: Grossregion | null;
}

type LandOhneGrossregion = Omit<Land, 'grossregion'>;

const KAFFEELAENDER: LandOhneGrossregion[] = [
	{ land: 'MX', name: 'Mexiko', erdteil: 'Amerika' },
	{ land: 'GT', name: 'Guatemala', erdteil: 'Amerika' },
	{ land: 'HN', name: 'Honduras', erdteil: 'Amerika' },
	{ land: 'SV', name: 'El Salvador', erdteil: 'Amerika' },
	{ land: 'NI', name: 'Nicaragua', erdteil: 'Amerika' },
	{ land: 'CR', name: 'Costa Rica', erdteil: 'Amerika' },
	{ land: 'PA', name: 'Panama', erdteil: 'Amerika' },
	{ land: 'JM', name: 'Jamaika', erdteil: 'Amerika' },
	{ land: 'CO', name: 'Kolumbien', erdteil: 'Amerika' },
	{ land: 'EC', name: 'Ecuador', erdteil: 'Amerika' },
	{ land: 'PE', name: 'Peru', erdteil: 'Amerika' },
	{ land: 'BO', name: 'Bolivien', erdteil: 'Amerika' },
	{ land: 'BR', name: 'Brasilien', erdteil: 'Amerika' },
	{ land: 'ET', name: 'Äthiopien', erdteil: 'Afrika' },
	{ land: 'KE', name: 'Kenia', erdteil: 'Afrika' },
	{ land: 'UG', name: 'Uganda', erdteil: 'Afrika' },
	{ land: 'RW', name: 'Ruanda', erdteil: 'Afrika' },
	{ land: 'BI', name: 'Burundi', erdteil: 'Afrika' },
	{ land: 'TZ', name: 'Tansania', erdteil: 'Afrika' },
	{ land: 'CD', name: 'Kongo', erdteil: 'Afrika' },
	{ land: 'YE', name: 'Jemen', erdteil: 'Asien und Pazifik' },
	{ land: 'IN', name: 'Indien', erdteil: 'Asien und Pazifik' },
	{ land: 'CN', name: 'China', erdteil: 'Asien und Pazifik' },
	{ land: 'VN', name: 'Vietnam', erdteil: 'Asien und Pazifik' },
	{ land: 'ID', name: 'Indonesien', erdteil: 'Asien und Pazifik' },
	{ land: 'PG', name: 'Papua-Neuguinea', erdteil: 'Asien und Pazifik' }
];

const UEBRIGE_ISO_CODES = `
	AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BJ BL BM BN BQ BS BT BV
	BW BY BZ CA CC CF CG CH CI CK CL CM CU CV CW CX CY CZ DE DJ DK DM DO DZ EE EG EH ER ES FI FJ
	FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GU GW GY HK HM HR HT HU IE IL IM IO
	IQ IR IS IT JE JO JP KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD
	ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MY MZ NA NC NE NF NG NL NO NP NR NU NZ OM
	PF PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR
	SS ST SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW UA UM US UY UZ VA VC VE VG VI VU
	WF WS YT ZA ZM ZW
`;

const ISO_CODES_JE_GROSSREGION: Record<Grossregion, string> = {
	mittelamerika: `
		AG AI AW BB BL BQ BS BZ CR CU CW DM DO GD GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PR SV SX
		TC TT VC VG VI
	`,
	suedamerika: 'AR BO BR BV CL CO EC FK GF GS GY PE PY SR UY VE',
	afrika: `
		AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW IO KE KM LR LS LY MA MG
		ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TF TG TN TZ UG YT ZA ZM ZW
	`,
	'asien-pazifik': `
		AE AF AM AS AU AZ BD BH BN BT CC CK CN CX CY FJ FM GE GU HK HM ID IL IN IQ IR JO JP KG KH KI
		KP KR KW KZ LA LB LK MH MM MN MO MP MV MY NC NF NP NR NU NZ OM PF PG PH PK PN PS PW QA SA SB
		SG SY TH TJ TK TL TM TO TR TV TW UM UZ VN VU WF WS YE
	`
};

const grossregionen = new Map(
	GROSSREGIONEN.flatMap(({ grossregion }) =>
		codesLesen(ISO_CODES_JE_GROSSREGION[grossregion]).map((land) => [land, grossregion] as const)
	)
);

const amtlich = new Intl.DisplayNames('de', { type: 'region' });

const weitereLaender = codesLesen(UEBRIGE_ISO_CODES)
	.map((land): LandOhneGrossregion => ({ land, name: amtlich.of(land) ?? land, erdteil: null }))
	.sort((a, b) => a.name.localeCompare(b.name, 'de'));

export const LAENDER: Land[] = [...KAFFEELAENDER, ...weitereLaender].map((land) => ({
	...land,
	grossregion: grossregionen.get(land.land) ?? null
}));

const namen = new Map<string, string>([
	...LAENDER.map(({ land, name }) => [land, name] as const),
	...GROSSREGIONEN.map(({ grossregion, name }) => [grossregion, name] as const)
]);

export function landname(herkunft: string): string {
	return namen.get(herkunft) ?? herkunft;
}

export function herkunftskennung(nameOderKennung: string): string | undefined {
	const gesuchte = nameOderKennung.trim();
	if (namen.has(gesuchte)) return gesuchte;
	return [...namen].find(([, name]) => name === gesuchte)?.[0];
}

export function istGrossregion(herkunft: string): boolean {
	return GROSSREGIONEN.some(({ grossregion }) => grossregion === herkunft);
}

export function grossregionVon(land: string): Grossregion | undefined {
	return grossregionen.get(land);
}

export function grossregionenErsetzen(herkunft: string[]): string[] {
	const ersetzte = new Set<string | undefined>(herkunft.map(grossregionVon));
	return herkunft.filter((kennung) => !ersetzte.has(kennung));
}

function codesLesen(codes: string): string[] {
	return codes.trim().split(/\s+/);
}
