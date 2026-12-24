import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite-plus';
import {
	datenbankPfadLesen,
	envDateiLaden,
	freienPortVerlangen,
	portLesen
} from './src/lib/server/umgebung';

const umgebung: Plugin = {
	name: 'bohnzo:umgebung',
	apply: 'serve',
	config(config, { mode }) {
		if (mode === 'test') return;
		envDateiLaden();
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

export default defineConfig({
	plugins: [
		umgebung,
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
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
		options: { typeAware: true, typeCheck: true, denyWarnings: true }
	},
	test: {
		expect: { requireAssertions: true },
		include: ['src/**/*.test.ts']
	}
});
