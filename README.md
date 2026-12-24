# Bohnzo

Barista-App für die Fellow Series 1, gebaut mit SvelteKit und Vite+.

Du brauchst Node 24 ab 24.11.0 und pnpm 11.

```sh
pnpm install                          # einrichten
pnpm dev --port 20460 --strictPort    # starten, auf http://localhost:20460
pnpm check                            # prüfen: Formatierung, Linting, Typen, Svelte
pnpm exec vp check --fix              # Formatierung und Linting korrigieren
pnpm test                             # testen
pnpm build                            # bauen, nach build/
PORT=20460 node build                 # das gebaute Ergebnis starten
```

Den Port wählst du beim Dev-Server mit `--port` (sonst 5173) und beim gebauten Ergebnis mit `PORT` (sonst 3000).
