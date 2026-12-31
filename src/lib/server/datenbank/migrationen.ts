export interface Migration {
	datei: string;
	sql: string;
}

export interface NummerierteMigration extends Migration {
	nummer: number;
}

const dateien = import.meta.glob<string>('./migrationen/*.sql', {
	eager: true,
	query: '?raw',
	import: 'default'
});

export const migrationenImRepo: Migration[] = Object.entries(dateien).map(([pfad, sql]) => ({
	datei: pfad.slice('./migrationen/'.length),
	sql
}));

export function migrationenOrdnen(migrationen: Migration[]): NummerierteMigration[] {
	const geordnet = migrationen
		.map((migration) => ({ ...migration, nummer: nummerLesen(migration.datei) }))
		.sort((a, b) => a.nummer - b.nummer);

	let vorige: NummerierteMigration | undefined;
	for (const migration of geordnet) {
		if (migration.nummer === vorige?.nummer) {
			const gleiche = geordnet.filter(({ nummer }) => nummer === migration.nummer);
			throw new Error(`Doppelte Migrationsnummer: ${gleiche.map(({ datei }) => datei).join(', ')}`);
		}
		if (migration.nummer !== (vorige?.nummer ?? 0) + 1) {
			throw new Error(
				`Lücke in den Migrationen zwischen ${vorige?.datei ?? 'dem Anfang'} und ${migration.datei}`
			);
		}
		vorige = migration;
	}
	return geordnet;
}

function nummerLesen(datei: string): number {
	const nummer = /^(\d{4})-.+\.sql$/.exec(datei)?.[1];
	if (!nummer) throw new Error(`Die Migration ${datei} heißt nicht 0001-<name>.sql`);
	return Number(nummer);
}
