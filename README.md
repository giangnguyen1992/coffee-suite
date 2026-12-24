# Bohnzo

Barista-App für die Fellow Series 1, gebaut mit SvelteKit und Vite+.

Du brauchst Node 24 ab 24.11.0 und pnpm 11.

```sh
pnpm install                                          # einrichten
pnpm exec playwright install --only-shell chromium    # einmalig, für pnpm test:e2e
pnpm dev                                              # starten, auf http://localhost:5173
pnpm check                                            # prüfen: Formatierung, Linting, Typen, Svelte
pnpm exec vp check --fix                              # Formatierung und Linting korrigieren
pnpm test                                             # testen
pnpm test:e2e                                         # im Browser testen, mit eigenem Server und frischer Datenbank
pnpm build                                            # bauen, nach build/
pnpm start                                            # das gebaute Ergebnis starten, auf http://localhost:3000
```

## Ports und Datenbank

| Variable | Gilt für | Sonst |
|---|---|---|
| `PORT` | `pnpm dev` und `pnpm start` | 5173 und 3000 |
| `PLAYWRIGHT_PORT` | den Server, den `pnpm test:e2e` startet | 4173 |
| `DATENBANK_PFAD` | die SQLite-Datei von `pnpm dev` und `pnpm start` | `./daten/bohnzo.sqlite` |

Die Werte kommen aus der Shell oder aus einer `.env` nach dem Muster von `.env.example`, die Shell geht vor. Ein zweiter Lauf daneben bekommt eigene Werte:

```sh
PORT=5273 DATENBANK_PFAD=./daten/zweiter-lauf.sqlite pnpm dev
PLAYWRIGHT_PORT=4273 pnpm test:e2e
```

Wird beim Rebase eine Migration umnummeriert, lösche die lokale Datenbank samt ihrer Dateien `-wal` und `-shm`.
