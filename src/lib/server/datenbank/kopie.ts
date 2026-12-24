import Database from 'better-sqlite3';
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const KOPIENAME =
	/^vor-migration-(?<stand>\d+)-(?<zeitpunkt>\d{4}(-\d\d){2}T(\d\d-){3}\d{3}Z)\.sqlite$/;
const KOPIEN_BEHALTEN = 5;

export async function kopieAnlegen(pfad: string, stand: number): Promise<void> {
	const ordner = join(dirname(pfad), 'kopien', basename(pfad));
	const unfertig = join(ordner, '.unfertig');
	rmSync(unfertig, { recursive: true, force: true });
	mkdirSync(unfertig, { recursive: true });

	const quelle = new Database(pfad, { readonly: true });
	try {
		await quelle.backup(join(unfertig, 'kopie.sqlite'));
	} finally {
		quelle.close();
	}

	const zeitpunkt = new Date().toISOString().replace(/[:.]/g, '-');
	const neue = `vor-migration-${stand}-${zeitpunkt}.sqlite`;
	renameSync(join(unfertig, 'kopie.sqlite'), join(ordner, neue));
	rmSync(unfertig, { recursive: true });
	alteEntfernen(ordner, neue, stand);
}

function alteEntfernen(ordner: string, neue: string, stand: number): void {
	const aeltere = readdirSync(ordner)
		.filter((datei) => datei !== neue)
		.flatMap((datei) => {
			const teile = KOPIENAME.exec(datei)?.groups;
			return teile ? [{ datei, stand: Number(teile.stand), zeitpunkt: teile.zeitpunkt ?? '' }] : [];
		})
		.sort((a, b) => b.zeitpunkt.localeCompare(a.zeitpunkt));
	const behalten = aeltere.filter((kopie) => kopie.stand !== stand).slice(0, KOPIEN_BEHALTEN - 1);

	for (const kopie of aeltere) {
		if (!behalten.includes(kopie)) rmSync(join(ordner, kopie.datei));
	}
}
