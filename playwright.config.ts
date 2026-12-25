import { defineConfig, devices } from '@playwright/test';
import { MCP_SCHLUESSEL, PASSWORT } from './e2e/passwort';
import { envDateiLaden, portLesen } from './src/lib/server/umgebung';

envDateiLaden();
const port = portLesen('PLAYWRIGHT_PORT', 4173);
const fellowPort = port + 1;
const fellowHost = `http://localhost:${fellowPort}`;
const datenbank = `e2e/.daten/${port}.sqlite`;

export default defineConfig({
	testDir: 'e2e',
	outputDir: `test-results/${port}`,
	forbidOnly: !!process.env.CI,
	workers: 1,
	use: { baseURL: `http://localhost:${port}`, ...devices['Desktop Chrome'] },
	webServer: [
		{
			command: 'pnpm fellow',
			port: fellowPort,
			reuseExistingServer: false,
			env: { FELLOW_HOST: fellowHost }
		},
		{
			command: `rm -f ${datenbank}* && pnpm dev`,
			port,
			reuseExistingServer: false,
			env: {
				PORT: String(port),
				DATENBANK_PFAD: datenbank,
				HAUSHALTSPASSWORT: PASSWORT,
				COOKIE_SCHLUESSEL: 'ein-erfundener-Schluessel-nur-fuer-Playwright',
				MCP_SCHLUESSEL,
				FELLOW_HOST: fellowHost,
				FELLOW_EMAIL: 'erfunden@example.invalid',
				FELLOW_PASSWORT: 'erfunden'
			}
		}
	]
});
