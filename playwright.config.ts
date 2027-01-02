import { defineConfig, devices } from '@playwright/test';
import { envDateiLaden, portLesen } from './src/lib/server/umgebung';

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
	webServer: {
		command: `node e2e/server.ts ${Array.from({ length: workers }, (_, worker) => portVon(worker)).join(' ')}`,
		wait: { stdout: /Alle Server laufen/ }
	}
});

function portVon(worker: number): number {
	return ersterPort + 2 * worker;
}
