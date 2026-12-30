import type { KnipConfig } from 'knip';

const SKRIPTE = /<script[^>]*>([\s\S]*?)<\/script>/g;

export default {
	entry: [
		// Die Seite des Testpults gibt es nur in pnpm dev, pnpm messen und pnpm test:e2e, deshalb endet sie auf .lokal.
		'src/routes/testpult/+page.lokal',
		// Läuft nur im Container, dort ruft betrieb/server.sh es auf.
		'betrieb/kopien.ts'
	],
	// umrisse/bauen.ts setzt den Namen der Karte aus dem Maßstab zusammen, das liest Knip nicht.
	ignoreDependencies: ['world-atlas'],
	compilers: {
		'.lokal': (seite: string) =>
			Array.from(seite.matchAll(SKRIPTE), ([, skript]) => skript).join('\n')
	}
} satisfies KnipConfig;
