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

## Testpult

Unter `/testpult` lädt `pnpm dev` fertige Beispielstände und zeigt alle Figuren in allen Stimmungen. Laden ersetzt ohne Nachfrage alles in der Datei aus `DATENBANK_PFAD`. Ohne eigene Angabe benutzt auch `pnpm start` diese Datei.

Ein neues Modul ergänzt seine Beispiele in `src/testpult/laden.ts`, und zwar nur über die Aufrufe der Module. Was der Stand dann enthält, steht in `src/testpult/beispielstaende.ts`. Zeiten rechnest du relativ zu jetzt und reichst sie in die Aufrufe hinein, denn feste Zeiten veralten.

Der Build enthält das Testpult nicht. Nach `pnpm build` findet dieser Befehl nichts:

```sh
grep -ril testpult build
```

## Umgebung

| Variable | Gilt für | Sonst |
|---|---|---|
| `PORT` | `pnpm dev` und `pnpm start` | 5173 und 3000 |
| `PLAYWRIGHT_PORT` | den Server, den `pnpm test:e2e` startet | 4173 |
| `DATENBANK_PFAD` | die SQLite-Datei von `pnpm dev` und `pnpm start` | `./daten/bohnzo.sqlite` |
| `HAUSHALTSPASSWORT` | das Passwort, mit dem man ein Gerät freischaltet | Pflicht |
| `COOKIE_SCHLUESSEL` | die Signatur der Cookies, mindestens 32 Zeichen, etwa aus `openssl rand -base64 32` | Pflicht |
| `MCP_SCHLUESSEL` | den Schlüssel, mit dem Claude `/mcp` öffnet, mindestens 32 Zeichen aus `A–Z a–z 0–9 - . _ ~ + /`, am Ende auch `=`. Nimm einen eigenen Wert, etwa aus `openssl rand -base64 32`, nicht das Haushaltspasswort. | Pflicht |
| `ORIGIN` | die Adresse von `pnpm start` ohne HTTPS davor, `http://localhost:<PORT>`. Ohne sie lehnt SvelteKit das Passwortformular mit 403 ab. | leer |

Die Werte kommen aus der Shell oder aus einer `.env` nach dem Muster von `.env.example`, die Shell geht vor. `pnpm dev` und `pnpm start` brechen ohne die drei Pflichtwerte ab, `pnpm test:e2e` bringt eigene mit.

Nimm ein langes Haushaltspasswort, denn nach fünf falschen Eingaben ist nur eine Minute Pause. Ein neues Passwort sperrt alle Geräte.

Ein zweiter Lauf daneben bekommt eigene Werte:

```sh
PORT=5273 DATENBANK_PFAD=./daten/zweiter-lauf.sqlite pnpm dev
PLAYWRIGHT_PORT=4273 pnpm test:e2e
```

Wird beim Rebase eine Migration umnummeriert, lösche die lokale Datenbank samt ihrer Dateien `-wal` und `-shm`.

## Claude verbinden

Claude liest Bohnzo über den MCP-Server unter `/mcp`. Claude Code verbindest du so mit `pnpm dev`:

```sh
claude mcp add --transport http bohnzo http://localhost:5173/mcp --header "Authorization: Bearer <MCP_SCHLUESSEL>"
```

In der Claude-App legst du einen eigenen Connector mit der Adresse `https://bohnzo.giangnguyen.de/mcp` an. Je nach Dialog trägst du den Schlüssel anders ein:

- Unter „API key“ wählst du „Authorization: Bearer“ und gibst nur den Schlüssel ein.
- Unter „Request headers“ heißt der Header `Authorization`, und vor den Schlüssel gehört `Bearer `.
