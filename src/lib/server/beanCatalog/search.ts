import { z } from 'zod';
import { landname } from '#lib/laender.ts';
import { database } from '../database';
import { sourceSchema, timestampFromText } from '../database/columns';
import {
	getraenkSchema,
	rezept,
	roestdatumSchema,
	WEGGEFALLEN,
	type Roestgrad
} from '../rezeptbuch';
import { ORIGIN, storedDetails } from './bean';
import { comparable } from './details';

const foundBeans = z.array(
	storedDetails.extend({
		id: z.number(),
		source: sourceSchema,
		state: z.enum(['open', 'unopened', 'finished']),
		unopenedBags: z.number(),
		roastDate: roestdatumSchema.nullable(),
		openedAt: timestampFromText.nullable(),
		openBagId: z.number().nullable(),
		nextBagId: z.number().nullable(),
		imageChangedAt: timestampFromText.nullable()
	})
);

const recipes = z.array(
	z.object({
		personId: z.number(),
		initial: z.string(),
		name: z.string(),
		drink: getraenkSchema
	})
);

const UNOPENED = `FROM packung
	WHERE bohne_id = bohne.id AND geoeffnet_am IS NULL AND leer_am IS NULL`;

export type FoundBean = ReturnType<typeof search>[number];

type SearchFilter = { query?: string; roastLevel?: Roestgrad; beanId?: number };

export function search({ query = '', roastLevel, beanId }: SearchFilter = {}) {
	const words = comparable(query).split(' ').filter(Boolean);
	return read(
		'bohne.id = coalesce(?, bohne.id) AND roestgrad = coalesce(?, roestgrad)',
		beanId ?? null,
		roastLevel ?? null
	).filter((bean) => {
		const text = searchTextOf(bean);
		return words.every((word) => text.includes(word));
	});
}

function searchTextOf(bean: z.infer<typeof foundBeans>[number]): string {
	const { name, roaster, origin, region, variety, processing, tastingNotes } = bean;
	const countries = origin.map(landname);
	return comparable(
		[name, roaster, ...countries, region, variety, processing, ...tastingNotes].join('\n')
	);
}

export function beansInStock(): FoundBean[] {
	return read('coalesce(open_bag.id, next_bag.id) IS NOT NULL');
}

export function card(id: number): FoundBean | null {
	return read('bohne.id = ?', id)[0] ?? null;
}

function read(condition: string, ...values: (string | number | null)[]) {
	const rows = database()
		.prepare(
			`SELECT bohne.id, name, roestgrad AS roastLevel, roesterei AS roaster, arabica_anteil AS arabicaShare,
				entkoffeiniert AS isDecaf, geschmackswoerter AS tastingNotes, shoplink AS shopLink,
				pastellfarbe AS pastelColor, aufbereitung AS processing, region, varietaet AS variety,
				anbauhoehe AS altitude, quelle AS source, ${ORIGIN},
				shown_bag.roestdatum AS roastDate, shown_bag.geoeffnet_am AS openedAt,
				open_bag.id AS openBagId, next_bag.id AS nextBagId, geaendert_am AS imageChangedAt,
				CASE
					WHEN open_bag.id IS NOT NULL THEN 'open'
					WHEN next_bag.id IS NOT NULL THEN 'unopened'
					ELSE 'finished'
				END AS state,
				(SELECT count(*) ${UNOPENED}) AS unopenedBags
			FROM bohne
			LEFT JOIN bohne_bild ON bohne_bild.bohne_id = bohne.id
			LEFT JOIN packung AS open_bag ON open_bag.bohne_id = bohne.id
				AND open_bag.geoeffnet_am IS NOT NULL AND open_bag.leer_am IS NULL
			LEFT JOIN packung AS next_bag ON next_bag.id = (
				SELECT id ${UNOPENED} ORDER BY angelegt_am, id LIMIT 1
			)
			LEFT JOIN packung AS shown_bag ON shown_bag.id = coalesce(open_bag.id, next_bag.id, (
				SELECT id FROM packung WHERE bohne_id = bohne.id ORDER BY leer_am DESC, id DESC LIMIT 1
			))
			WHERE ${condition}
			ORDER BY coalesce(
				shown_bag.leer_am, shown_bag.geoeffnet_am, (SELECT max(angelegt_am) ${UNOPENED})
			) DESC, bohne.id DESC`
		)
		.all(...values);
	return foundBeans.parse(rows).map((bean) => ({
		...bean,
		grindSettings: bean.state === 'open' ? readGrindSettings(bean.id) : []
	}));
}

function readGrindSettings(beanId: number) {
	const order = getraenkSchema.options;
	const existing = recipes.parse(
		database()
			.prepare(
				`SELECT person_id AS personId, kuerzel AS initial, name, getraenk AS drink
				FROM rezept JOIN person ON person.id = person_id
				WHERE bohne_id = ? AND NOT ${WEGGEFALLEN}`
			)
			.all(beanId)
	);
	return existing
		.sort((a, b) => a.personId - b.personId || order.indexOf(a.drink) - order.indexOf(b.drink))
		.flatMap(({ initial, name, drink }) => {
			const grindSetting =
				rezept({ kuerzel: initial, bohneId: beanId, getraenk: drink })?.beste.mahlgrad ?? null;
			return grindSetting === null ? [] : [{ initial, name, drink, grindSetting }];
		});
}
