import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { createConnection } from 'node:net';
import { setTimeout as warten } from 'node:timers/promises';
import { MCP_SCHLUESSEL, PASSWORT } from './passwort.ts';

// Playwright startet mehrere webServer nacheinander. Hier starten alle zugleich.
const ports = process.argv.slice(2).map(Number);
await Promise.all(ports.map(starten));
console.log('Alle Server laufen');

async function starten(port: number): Promise<void> {
	const fellowPort = port + 1;
	const fellowHost = `http://localhost:${fellowPort}`;
	const datenbank = `e2e/.daten/${port}.sqlite`;
	for (const endung of ['', '-wal', '-shm']) rmSync(datenbank + endung, { force: true });
	await Promise.all([
		prozessStarten('src/simulierte-fellow/starten.ts', fellowPort, { FELLOW_HOST: fellowHost }),
		prozessStarten('.svelte-kit/e2e', port, {
			PORT: String(port),
			ORIGIN: `http://localhost:${port}`,
			BODY_SIZE_LIMIT: '20M',
			DATENBANK_PFAD: datenbank,
			HAUSHALTSPASSWORT: PASSWORT,
			COOKIE_SCHLUESSEL: 'ein-erfundener-Schluessel-nur-fuer-Playwright',
			MCP_SCHLUESSEL,
			FELLOW_HOST: fellowHost,
			FELLOW_EMAIL: 'erfunden@example.invalid',
			FELLOW_PASSWORT: 'erfunden'
		})
	]);
}

async function prozessStarten(
	datei: string,
	port: number,
	env: Record<string, string>
): Promise<void> {
	if (await nimmtAn(port)) throw new Error(`Auf Port ${port} läuft schon etwas`);
	const prozess = spawn(process.execPath, [datei], {
		env: { ...process.env, ...env },
		stdio: ['ignore', 'inherit', 'inherit']
	});
	prozess.on('exit', (code) => {
		console.error(`${datei} auf Port ${port} endet mit ${code}`);
		process.exit(1);
	});
	while (!(await nimmtAn(port))) await warten(50);
}

function nimmtAn(port: number): Promise<boolean> {
	return new Promise((fertig) => {
		const verbindung = createConnection({ port, host: 'localhost' });
		verbindung.on('connect', () => {
			verbindung.destroy();
			fertig(true);
		});
		verbindung.on('error', () => fertig(false));
	});
}
