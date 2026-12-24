export const ERDTEILE = ['Amerika', 'Afrika', 'Asien und Pazifik'] as const;

export interface Land {
	land: string;
	name: string;
	erdteil: (typeof ERDTEILE)[number] | null;
}

const KAFFEELAENDER: Land[] = [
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

const amtlich = new Intl.DisplayNames('de', { type: 'region' });

const weitereLaender = UEBRIGE_ISO_CODES.trim()
	.split(/\s+/)
	.map((land): Land => ({ land, name: amtlich.of(land) ?? land, erdteil: null }))
	.sort((a, b) => a.name.localeCompare(b.name, 'de'));

export const LAENDER: Land[] = [...KAFFEELAENDER, ...weitereLaender];

const namen = new Map(LAENDER.map(({ land, name }) => [land, name]));

export function landname(land: string): string {
	return namen.get(land) ?? land;
}
