import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite-plus';

export default defineConfig({
	plugins: [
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
