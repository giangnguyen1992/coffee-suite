import {
	backUpBeforeRestore,
	createBackup,
	listBackups,
	restoreBackup
} from '../src/lib/server/database/backup.ts';
import { readDatabasePath } from '../src/lib/server/environment.ts';
import { existsSync } from 'node:fs';

const AUFRUF = `Aufruf:
  node betrieb/kopien.ts auflisten
  node betrieb/kopien.ts anlegen vor-deploy
  node betrieb/kopien.ts anlegen vor-zurueckspielen [<Name der gewählten Kopie>]
  node betrieb/kopien.ts einspielen <Name>`;

const [aufgabe, ...argumente] = process.argv.slice(2);

try {
	await erledigen(readDatabasePath());
} catch (fehler) {
	console.error(fehler instanceof Error ? fehler.message : fehler);
	process.exitCode = 1;
}

async function erledigen(pfad: string): Promise<void> {
	const [erstes, zweites] = argumente;
	if (aufgabe === 'auflisten') return auflisten(pfad);
	if (aufgabe === 'anlegen' && erstes === 'vor-deploy') return vorDeploy(pfad);
	if (aufgabe === 'anlegen' && erstes === 'vor-zurueckspielen') {
		return vorZurueckspielen(pfad, zweites);
	}
	if (aufgabe === 'einspielen' && erstes !== undefined) return restoreBackup(pfad, erstes);
	throw new Error(AUFRUF);
}

function auflisten(pfad: string): void {
	const kopien = listBackups(pfad);
	if (kopien.length === 0) return console.log('Es gibt noch keine Kopien.');
	const laengster = Math.max(...kopien.map(({ name }) => name.length));
	for (const { name, kind, timestamp, size } of kopien) {
		const am = timestamp.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'medium' });
		const kilobyte = Math.ceil(size / 1024).toLocaleString('de-DE');
		console.log(`${name.padEnd(laengster)}  ${kind.padEnd(18)}  ${am}  ${kilobyte} KB`);
	}
}

async function vorDeploy(pfad: string): Promise<void> {
	if (!existsSync(pfad)) return console.error('Es gibt noch keine Datenbank, die Kopie entfällt.');
	console.log(await createBackup(pfad, 'vor-deploy'));
}

async function vorZurueckspielen(pfad: string, gewaehlt?: string): Promise<void> {
	const sicherung = await backUpBeforeRestore(pfad, gewaehlt);
	switch (sicherung.status) {
		case 'created':
			return console.log(sicherung.name);
		case 'damaged':
			return console.error(
				`Die Datenbank ist beschädigt, sie liegt unverändert als ${sicherung.name} neben den Kopien.`
			);
		case 'no-database':
			return console.error('Es gibt keine Datenbank, die Sicherung entfällt.');
		default:
			return sicherung satisfies never;
	}
}
