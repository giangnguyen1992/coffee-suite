import { defineConfig, devices } from '@playwright/test';
import { PASSWORT } from './e2e/passwort';
import { envDateiLaden, portLesen } from './src/lib/server/umgebung';

envDateiLaden();
const port = portLesen('PLAYWRIGHT_PORT', 4173);
const datenbank = `e2e/.daten/${port}.sqlite`;

export default defineConfig({
	testDir: 'e2e',
	outputDir: `test-results/${port}`,
	forbidOnly: !!process.env.CI,
	workers: 1,
	use: { baseURL: `http://localhost:${port}`, ...devices['Desktop Chrome'] },
	webServer: {
		command: `rm -f ${datenbank}* && pnpm dev`,
		port,
		reuseExistingServer: false,
		env: {
			PORT: String(port),
			DATENBANK_PFAD: datenbank,
			HAUSHALTSPASSWORT: PASSWORT,
			COOKIE_SCHLUESSEL: 'ein-erfundener-Schluessel-nur-fuer-Playwright',
			MCP_SCHLUESSEL: 'ein-erfundener-MCP-Schluessel-nur-fuer-Playwright'
		}
	}
});
