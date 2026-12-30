export interface Migration {
	file: string;
	sql: string;
}

export interface NumberedMigration extends Migration {
	number: number;
}

const files = import.meta.glob<string>('./migrations/*.sql', {
	eager: true,
	query: '?raw',
	import: 'default'
});

export const repoMigrations: Migration[] = Object.entries(files).map(([path, sql]) => ({
	file: path.slice('./migrations/'.length),
	sql
}));

export function orderMigrations(migrations: Migration[]): NumberedMigration[] {
	const ordered = migrations
		.map((migration) => ({ ...migration, number: readNumber(migration.file) }))
		.sort((a, b) => a.number - b.number);

	let previous: NumberedMigration | undefined;
	for (const migration of ordered) {
		if (migration.number === previous?.number) {
			const duplicates = ordered.filter(({ number }) => number === migration.number);
			throw new Error(
				`Duplicate migration number: ${duplicates.map(({ file }) => file).join(', ')}`
			);
		}
		if (migration.number !== (previous?.number ?? 0) + 1) {
			throw new Error(
				`Gap in the migrations between ${previous?.file ?? 'the start'} and ${migration.file}`
			);
		}
		previous = migration;
	}
	return ordered;
}

function readNumber(file: string): number {
	const number = /^(\d{4})-.+\.sql$/.exec(file)?.[1];
	if (!number) throw new Error(`The migration ${file} is not named 0001-<name>.sql`);
	return Number(number);
}
