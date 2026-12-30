# Entwickeln

Du brauchst Node 24 ab 24.11.0 und pnpm 11.

```sh
pnpm install                                          # einrichten
pnpm exec playwright install --only-shell chromium webkit    # einmalig, für pnpm test:e2e
pnpm dev                                              # starten, auf http://localhost:5173
pnpm fellow                                           # die simulierte Fellow starten, an der Adresse aus FELLOW_HOST
pnpm check                                            # prüfen: Formatierung, Linting, Typen, Svelte
pnpm exec vp check --fix                              # Formatierung und Linting korrigieren
pnpm test                                             # testen
pnpm test:e2e                                         # die App mit Testpult bauen und im Browser testen, mit frischen Datenbanken
pnpm knip                                             # Code, Exporte und Pakete suchen, die niemand benutzt
pnpm build                                            # bauen, nach build/
pnpm start                                            # das gebaute Ergebnis starten, auf http://localhost:3000
pnpm abgleich                                         # prüfen, ob die simulierte Fellow tut, was der Abgleich erwartet
pnpm messen                                           # die vier Grenzwerte messen, dauert einige Minuten
pnpm messen Ruckler                                   # nur die Stellen messen, deren Name die Angabe enthält
pnpm umrisse                                          # Umrisse und Weltkarte neu zeichnen, aus Natural Earth und der Landeskunde
```

## Testpult

Unter `/testpult` lädt `pnpm dev` fertige Beispielstände und zeigt alle Figuren in allen Stimmungen. Ein Knopf je Macke führt sie vor. Laden ersetzt ohne Nachfrage alles in der Datei aus `DATENBANK_PFAD`. Ohne eigene Angabe benutzt auch `pnpm start` diese Datei.

Der Abschnitt „Waage“ spielt die Kurven aus `src/lib/waage/kurven/` ab, als kämen sie von einer echten Waage. „Anhalten“ schließt wieder die echte an.

Der Abschnitt „Fellow“ schaltet Fehler der simulierten Fellow ein und zeigt, was die App davon merkt. Dafür läuft `pnpm fellow` daneben.

Ein neues Modul ergänzt seine Beispiele in `src/testpult/laden.ts`, und zwar nur über die Aufrufe der Module. Allein „Alte Getränke“ setzt Namen per SQL, denn die Module schreiben sie nicht mehr. Was der Stand dann enthält, steht in `src/testpult/beispielstaende.ts`. Zeiten rechnest du relativ zu jetzt und reichst sie in die Aufrufe hinein, denn feste Zeiten veralten.

Der Build enthält das Testpult nicht. Nach `pnpm build` findet dieser Befehl nichts:

```sh
grep -ril testpult build
```

## Umgebung

| Variable | Gilt für | Sonst |
|---|---|---|
| `PORT` | `pnpm dev` und `pnpm start` | 5173 und 3000 |
| `PLAYWRIGHT_PORT` | den ersten von acht Ports für `pnpm test:e2e`: vier Server, die simulierte Fellow jeweils auf dem Port danach | 4173 |
| `MESSEN_PORT` | den Server, den `pnpm messen` startet, seine simulierte Fellow läuft auf dem Port danach. 4369 und 4370 gehen nicht, 4370 ist die Sperre. | 4373 |
| `DATENBANK_PFAD` | die SQLite-Datei von `pnpm dev` und `pnpm start` | `./daten/bohnzo.sqlite` |
| `HAUSHALTSPASSWORT` | das Passwort, mit dem man ein Gerät freischaltet, mindestens 12 Zeichen | Pflicht |
| `COOKIE_SCHLUESSEL` | die Signatur der Cookies, mindestens 32 Zeichen, etwa aus `openssl rand -base64 32` | Pflicht |
| `MCP_SCHLUESSEL` | den Schlüssel, mit dem Claude `/mcp` öffnet, mindestens 32 Zeichen aus `A–Z a–z 0–9 - . _ ~ + /`, am Ende auch `=`. Nimm einen eigenen Wert, etwa aus `openssl rand -base64 32`, nicht das Haushaltspasswort. | Pflicht |
| `ORIGIN` | die Adresse von `pnpm start` ohne HTTPS davor, `http://localhost:<PORT>`. Ohne sie lehnt SvelteKit das Passwortformular mit 403 ab. | leer |
| `SENTRY_DSN` | die Meldung unerwarteter Fehler an Sentry, nur auf dem Server | leer, dann wird nichts gemeldet |
| `BOHNZO_ORT` | den Ort, an dem die App läuft: `server` oder gar nicht gesetzt. Das Image setzt ihn. | leer |
| `FELLOW_HOST` | die simulierte Fellow, für die App und für `pnpm fellow`: `http://localhost:<Port>` oder `http://127.0.0.1:<Port>`, ohne Pfad | nicht gesetzt, auch nicht leer |
| `FELLOW_EMAIL`, `FELLOW_PASSWORT` | den Login bei Fellow, gelesen erst beim ersten Aufruf an Fellow. Lokal erfundene Werte, die simulierte nimmt jeden. | dann scheitert der Aufruf |

Welche Fellow die App benutzt, entscheidet der Ort, nicht die Variable:

| Ort | Fellow |
|---|---|
| `BOHNZO_ORT=server` | die echte, `FELLOW_HOST` darf nicht gesetzt sein, auch nicht leer |
| überall sonst | nur die simulierte unter `FELLOW_HOST`. Fehlt die Variable, spricht die App mit keiner Fellow. |

Die Ausnahme ist kein Teil der App: `pnpm abgleich --echt` spricht von Giangs Mac aus mit der echten, erst nach seiner Zustimmung am Terminal.

Die Werte kommen aus der Shell oder aus einer `.env` nach dem Muster von `.env.example`, die Shell geht vor. `pnpm dev` und `pnpm start` brechen ohne die drei Pflichtwerte ab, `pnpm test:e2e` bringt eigene mit.

Nach fünf falschen Eingaben macht die Passwortseite Pause, für alle Geräte zusammen: erst 1 Minute, bei jeder weiteren Sperre 2, 4, 8 und dann immer 15 Minuten. Nach dem richtigen Passwort oder 24 Stunden nach der letzten Pause geht es wieder bei 1 Minute los. Ein neues Passwort sperrt alle Geräte.

Ein zweiter Lauf daneben bekommt eigene Werte:

```sh
FELLOW_HOST=http://localhost:4673 pnpm fellow
PORT=5273 DATENBANK_PFAD=./daten/zweiter-lauf.sqlite FELLOW_HOST=http://localhost:4673 pnpm dev
PLAYWRIGHT_PORT=4273 pnpm test:e2e
```

Die simulierte Fellow vergisst beim Beenden alles.

Wird beim Rebase eine Migration umnummeriert, lösche die lokale Datenbank samt ihrer Dateien `-wal` und `-shm`.

## Browsertests

`pnpm test:e2e` baut die App mit Testpult nach `.svelte-kit/e2e` und testet sie mit vier Workern. Jeder hat einen eigenen Server, eine eigene Datenbank und eine eigene simulierte Fellow, denn ein Beispielstand ersetzt alles in der Datenbank. `pnpm exec playwright test` baut nicht und testet den letzten Build.

```sh
pnpm test:e2e shotende        # nur die Dateien, deren Name die Angabe enthält
pnpm test:e2e --shard=1/4     # der erste von vier Teilen, wie in der CI
```

Die CI verteilt die Tests auf vier Runner. Jeder Job bricht nach 6 Minuten ab. So lange dauerten die letzten Läufe auf `main`, in Sekunden:

```sh
gh run list --workflow ci.yml --branch main --json createdAt,updatedAt,conclusion,displayTitle \
	--jq '.[] | "\((.updatedAt | fromdate) - (.createdAt | fromdate))\t\(.conclusion)\t\(.displayTitle)"'
```

## Messen

`pnpm messen` baut die App mit Testpult nach `.svelte-kit/messen` und misst sie in Google Chrome, mit sechsfach gedrosseltem Prozessor, eigener Datenbank und eigener simulierter Fellow. Ein gerissener Grenzwert endet mit Exit-Code 1. Neue Seiten ergänzen ihren Messpunkt in `messen/messpunkte.ts`.

Auf einem Rechner läuft immer nur eine Messung, auch über mehrere Worktrees hinweg. Eine zweite sagt, auf welche sie wartet, und baut und misst danach von selbst. Port 4370 dient dabei als Sperre.

Mit einer Angabe misst der Befehl nur die Stellen, deren Name sie enthält, und nennt am Ende ihre Zahl. Der Name besteht aus Grenzwert und Stelle, etwa „Ruckler: Verschieben der Weltkarte“. Groß- und Kleinschreibung zählen nicht. Passt keine Stelle, listet er alle Namen.

```sh
pnpm messen Ruckler                      # alle Stellen eines Grenzwerts
pnpm messen Verschieben der Weltkarte    # eine Stelle, unter jedem Grenzwert, der sie misst
```

## Abgleich

Der Abgleich führt dieselben acht Prüfungen gegen die simulierte und gegen die echte Fellow aus. `pnpm abgleich` startet dafür eine eigene simulierte und braucht keine Variable. Bei einer Abweichung endet er mit Exit-Code 1.

```sh
pnpm abgleich --echt    # gegen die echte Fellow, nur von Giang
```

Gegen die echte läuft er vor der ersten Version und danach nur, wenn etwas nicht geht oder die Maschine ein Update bekam. Er legt ein Testprofil an, ändert es, schaltet kurz um, stellt das vorher aktive Profil wieder her und löscht das Testprofil, auch nach einem Fehler oder Strg+C. Währenddessen tippt niemand ein Getränk an.

Die Zugangsdaten kommen aus einer `.env` außerhalb des Repos, ihr Ordner steht in `src/abgleich/starten.ts`. Vor dem ersten Mal prüfst du, ob dort die Namen `FELLOW_EMAIL` und `FELLOW_PASSWORT` stehen. Heißen sie dort anders, trag sie unter diesen Namen nach.
