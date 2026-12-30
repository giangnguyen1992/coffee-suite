import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite-plus';
import { MASCHINENMODULE } from './lint/bohnzo';
import {
	cookieSchluesselLesen,
	datenbankPfadLesen,
	envDateiLaden,
	fellowErlauben,
	freienPortVerlangen,
	haushaltspasswortLesen,
	mcpSchluesselLesen,
	portLesen,
	sentryDsnLesen
} from './src/lib/server/environment';

const umgebung: Plugin = {
	name: 'bohnzo:umgebung',
	apply: 'serve',
	config(config, { mode }) {
		if (mode === 'test') return;
		envDateiLaden();
		haushaltspasswortLesen();
		cookieSchluesselLesen();
		mcpSchluesselLesen();
		fellowErlauben();
		sentryDsnLesen();
		datenbankPfadLesen();
		const port = config.server?.port ?? portLesen('PORT', 5173);
		return { cacheDir: `node_modules/.vite/${port}`, server: { port, strictPort: true } };
	},
	configureServer(server) {
		if (server.config.mode === 'test') return;
		const lauschen = server.listen.bind(server);
		server.listen = async (...argumente) => {
			await freienPortVerlangen(server.config.server.port);
			return lauschen(...argumente);
		};
	}
};

const MODI_MIT_TESTPULT = ['messen', 'e2e'];

export default defineConfig(({ command, mode }) => ({
	plugins: [
		umgebung,
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
				experimental: { async: true }
			},
			experimental: { remoteFunctions: true },
			extensions:
				command === 'serve' || MODI_MIT_TESTPULT.includes(mode)
					? ['.svelte', '.lokal']
					: ['.svelte'],
			version: { name: process.env.BOHNZO_COMMIT || undefined, pollInterval: 5 * 60 * 1000 },
			adapter: adapter(MODI_MIT_TESTPULT.includes(mode) ? { out: `.svelte-kit/${mode}` } : {})
		})
	],
	fmt: {
		svelte: true,
		useTabs: true,
		singleQuote: true,
		trailingComma: 'none',
		printWidth: 100,
		ignorePatterns: ['**/*.md']
	},
	lint: {
		options: { typeAware: true, typeCheck: true, denyWarnings: true },
		jsPlugins: ['./lint/bohnzo.ts'],
		rules: {
			'bohnzo/sql-nur-in-modulen': 'error',
			'bohnzo/datenbank-nur-in-modulen': 'error',
			'bohnzo/nur-eigene-tabellen': 'error'
		},
		overrides: [
			{
				// Diese Module sind mit „nur in den Modulen“ gemeint.
				files: ['src/lib/server/{rezeptbuch,bohnenkatalog,geschmack,theke,maschine,datenbank}/**'],
				rules: {
					'bohnzo/sql-nur-in-modulen': 'off',
					'bohnzo/datenbank-nur-in-modulen': 'off'
				}
			},
			{
				// Migrationen lassen sich nur mit Zeilen in fremden Tabellen prüfen.
				files: ['src/lib/server/datenbank/{*.test,vorbereitung}.ts'],
				rules: { 'bohnzo/nur-eigene-tabellen': 'off' }
			},
			{
				files: [
					// Leert alle Tabellen auf einmal, das kann kein einzelnes Modul.
					'src/testpult/leeren.ts',
					// Setzt Namen, die kein Modul mehr annimmt.
					'src/testpult/alteGetraenke.ts',
					// Zählt die Zeilen aller Tabellen und lässt das Laden per Trigger scheitern.
					'src/testpult/laden.test.ts',
					// Kopiert eine eigene kleine Datenbank ohne die Tabellen der App.
					'betrieb/kopien.test.ts'
				],
				rules: {
					'bohnzo/sql-nur-in-modulen': 'off',
					'bohnzo/datenbank-nur-in-modulen': 'off'
				}
			},
			{
				// Kopiert die Datei im Container, wo die App nicht läuft, und importiert dafür kopie.ts.
				files: ['betrieb/kopien.ts'],
				rules: { 'bohnzo/datenbank-nur-in-modulen': 'off' }
			},
			{
				files: ['src/lib/server/mcp/**', 'src/routes/mcp/**'],
				rules: {
					'bohnzo/mcp-ohne-maschine': 'error',
					'no-restricted-imports': [
						'error',
						{
							patterns: [
								{
									regex: MASCHINENMODULE,
									message: 'MCP-Code importiert nie theke oder maschine.'
								}
							]
						}
					]
				}
			}
		]
	},
	test: {
		expect: { requireAssertions: true },
		include: ['{src,lint,betrieb,messen}/**/*.test.ts']
	}
}));
