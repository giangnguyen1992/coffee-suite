import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';
import { MCP_SCHLUESSEL, PASSWORT } from './e2e/passwort';
import { envDateiLaden, portLesen } from './src/lib/server/environment';

envDateiLaden();
const ersterPort = portLesen('PLAYWRIGHT_PORT', 4173);
// Mehr verträgt ein Runner mit vier Kernen nicht, ab sechs reißen dort Zeitlimits.
const workers = 4;

// Jeder Worker hat einen eigenen Server mit eigener Datenbank und eigener simulierter Fellow.
// Er lädt diese Datei selbst noch einmal, dann steht seine Nummer in TEST_PARALLEL_INDEX.
const eigenerPort = portVon(Number(process.env.TEST_PARALLEL_INDEX ?? 0));

export default defineConfig({
	testDir: 'e2e',
	outputDir: `test-results/${ersterPort}`,
	forbidOnly: !!process.env.CI,
	fullyParallel: true,
	workers,
	use: { baseURL: `http://localhost:${eigenerPort}`, ...devices['Desktop Chrome'] },
	webServer: Array.from({ length: workers }, (_, worker) => serverFuer(portVon(worker))).flat()
});

function portVon(worker: number): number {
	return ersterPort + 2 * worker;
}

function serverFuer(port: number): Extract<PlaywrightTestConfig['webServer'], unknown[]> {
	const fellowPort = port + 1;
	const fellowHost = `http://localhost:${fellowPort}`;
	const datenbank = `e2e/.daten/${port}.sqlite`;
	return [
		{
			command: 'pnpm fellow',
			port: fellowPort,
			reuseExistingServer: false,
			env: { FELLOW_HOST: fellowHost }
		},
		{
			command: `rm -f ${datenbank}* && node .svelte-kit/e2e`,
			port,
			reuseExistingServer: false,
			env: {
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
			}
		}
	];
}
