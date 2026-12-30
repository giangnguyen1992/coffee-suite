import { z } from 'zod';
import { PASTELLFARBEN, type Pastellfarbe } from '#lib/pastellfarben.ts';
import { database } from '../database';
import { sourceSchema, type Source } from '../database/columns';
import { packungSpeichern, roestdatumSchema } from '../rezeptbuch';
import { bean } from './bean';
import { comparable, detailsSchema, type Details } from './details';
import { search, type FoundBean } from './search';

export type SaveResult =
	| { result: 'saved'; beanId: number; bagId?: number }
	| { result: 'already-exists'; beans: FoundBean[] };

export function save(input: {
	id?: number;
	details: z.input<typeof detailsSchema>;
	roastDate?: string;
	force?: boolean;
	source: Source;
	now: Date;
}): SaveResult {
	const { id, force = false, now } = input;
	const details = detailsSchema.parse(input.details);
	const roastDate = roestdatumSchema.optional().parse(input.roastDate);
	const source = sourceSchema.parse(input.source);
	return database()
		.transaction((): SaveResult => {
			const before = id === undefined ? null : bean(id);
			if (id !== undefined && !before) throw new Error(`Bean ${id} does not exist`);
			if (!force && !(before && isSameBean(before, details))) {
				const beans = findDuplicates(details, id);
				if (beans.length > 0) return { result: 'already-exists', beans };
			}
			if (id !== undefined && before) {
				replace(id, details, before.pastelColor);
				return { result: 'saved', beanId: id };
			}
			const beanId = create(details, source, now);
			const bagId = packungSpeichern({ bohneId: beanId, roestdatum: roastDate, jetzt: now });
			return { result: 'saved', beanId, bagId };
		})
		.immediate();
}

type Identity = Pick<Details, 'name' | 'roastLevel' | 'roaster'>;

function hasSameName(one: Identity, other: Identity): boolean {
	return comparable(one.name) === comparable(other.name) && one.roastLevel === other.roastLevel;
}

function hasSameRoaster(one: Identity, other: Identity): boolean {
	return comparable(one.roaster ?? '') === comparable(other.roaster ?? '');
}

export function isSameBean(before: Identity, after: Identity): boolean {
	return hasSameName(before, after) && hasSameRoaster(before, after);
}

function findDuplicates(details: Details, ownId: number | undefined): FoundBean[] {
	const sameNamed = search().filter((other) => other.id !== ownId && hasSameName(other, details));
	const lacksRoaster = (other: FoundBean) => other.roaster === null || details.roaster === null;
	return [
		...sameNamed.filter((other) => hasSameRoaster(other, details)),
		...sameNamed.filter((other) => !hasSameRoaster(other, details) && lacksRoaster(other))
	];
}

function replace(id: number, details: Details, previousColor: Pastellfarbe): void {
	database()
		.prepare(
			`UPDATE bohne SET name = @name, roestgrad = @roastLevel, roesterei = @roaster,
				arabica_anteil = @arabicaShare, entkoffeiniert = @isDecaf,
				geschmackswoerter = @tastingNotes, shoplink = @shopLink, pastellfarbe = @pastelColor,
				aufbereitung = @processing, region = @region, varietaet = @variety,
				anbauhoehe = @altitude
			WHERE id = @id`
		)
		.run({ ...columns(details, previousColor), id });
	saveCountries(id, details.origin);
}

function create(details: Details, source: Source, now: Date): number {
	const { lastInsertRowid } = database()
		.prepare(
			`INSERT INTO bohne (name, roestgrad, roesterei, arabica_anteil, entkoffeiniert,
				geschmackswoerter, shoplink, pastellfarbe, aufbereitung, region, varietaet, anbauhoehe,
				quelle, angelegt_am)
			VALUES (@name, @roastLevel, @roaster, @arabicaShare, @isDecaf,
				@tastingNotes, @shopLink, @pastelColor, @processing, @region, @variety, @altitude,
				@source, @at)`
		)
		.run({ ...columns(details, rarestColor()), source, at: now.toISOString() });
	const beanId = Number(lastInsertRowid);
	saveCountries(beanId, details.origin);
	return beanId;
}

function columns(details: Details, fallbackColor: Pastellfarbe) {
	return {
		...details,
		isDecaf: Number(details.isDecaf),
		tastingNotes: JSON.stringify(details.tastingNotes),
		pastelColor: details.pastelColor ?? fallbackColor
	};
}

function saveCountries(beanId: number, origin: string[]): void {
	database().prepare('DELETE FROM bohne_land WHERE bohne_id = ?').run(beanId);
	const insert = database().prepare('INSERT INTO bohne_land (bohne_id, land) VALUES (?, ?)');
	for (const country of origin) insert.run(beanId, country);
}

function rarestColor(): Pastellfarbe {
	const usedColors = database().prepare('SELECT pastellfarbe FROM bohne').pluck().all();
	const count = (color: Pastellfarbe) =>
		usedColors.filter((usedColor) => usedColor === color).length;
	return PASTELLFARBEN.map(({ pastellfarbe: pastelColor }) => pastelColor).reduce((rarest, color) =>
		count(color) < count(rarest) ? color : rarest
	);
}
