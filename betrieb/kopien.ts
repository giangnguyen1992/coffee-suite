import {
	kopieAnlegen,
	kopieEinspielen,
	kopienAuflisten,
	vorZurueckspielenSichern
} from '../src/lib/server/datenbank/kopie.ts';
import { datenbankPfadLesen } from '../src/lib/server/environment.ts';
import { existsSync } from 'node:fs';

const AUFRUF = `Aufruf:
  node betrieb/kopien.ts auflisten
  node betrieb/kopien.ts anlegen vor-deploy
  node betrieb/kopien.ts anlegen vor-zurueckspielen [<Name der gewählten Kopie>]
  node betrieb/kopien.ts einspielen <Name>`;

const [aufgabe, ...argumente] = process.argv.slice(2);

try {
	await erledigen(datenbankPfadLesen());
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
	if (aufgabe === 'einspielen' && erstes !== undefined) return kopieEinspielen(pfad, erstes);
	throw new Error(AUFRUF);
}

function auflisten(pfad: string): void {
	const kopien = kopienAuflisten(pfad);
	if (kopien.length === 0) return console.log('Es gibt noch keine Kopien.');
	const laengster = Math.max(...kopien.map(({ name }) => name.length));
	for (const { name, art, zeitpunkt, groesse } of kopien) {
		const am = zeitpunkt.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'medium' });
		const kilobyte = Math.ceil(groesse / 1024).toLocaleString('de-DE');
		console.log(`${name.padEnd(laengster)}  ${art.padEnd(18)}  ${am}  ${kilobyte} KB`);
	}
}

async function vorDeploy(pfad: string): Promise<void> {
	if (!existsSync(pfad)) return console.error('Es gibt noch keine Datenbank, die Kopie entfällt.');
	console.log(await kopieAnlegen(pfad, 'vor-deploy'));
}

async function vorZurueckspielen(pfad: string, gewaehlt?: string): Promise<void> {
	const sicherung = await vorZurueckspielenSichern(pfad, gewaehlt);
	switch (sicherung.status) {
		case 'angelegt':
			return console.log(sicherung.name);
		case 'beschaedigt':
			return console.error(
				`Die Datenbank ist beschädigt, sie liegt unverändert als ${sicherung.name} neben den Kopien.`
			);
		case 'keine-datenbank':
			return console.error('Es gibt keine Datenbank, die Sicherung entfällt.');
		default:
			return sicherung satisfies never;
	}
}
