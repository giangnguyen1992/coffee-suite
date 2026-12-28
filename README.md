# Bohnzo

Barista-App für die Fellow Series 1, gebaut mit SvelteKit und Vite+.

Du brauchst Node 24 ab 24.11.0 und pnpm 11.

```sh
pnpm install                                          # einrichten
pnpm exec playwright install --only-shell chromium webkit    # einmalig, für pnpm test:e2e
pnpm dev                                              # starten, auf http://localhost:5173
pnpm fellow                                           # die simulierte Fellow starten, an der Adresse aus FELLOW_HOST
pnpm check                                            # prüfen: Formatierung, Linting, Typen, Svelte
pnpm exec vp check --fix                              # Formatierung und Linting korrigieren
pnpm test                                             # testen
pnpm test:e2e                                         # im Browser testen, mit eigenem Server und frischer Datenbank
pnpm knip                                             # Code, Exporte und Pakete suchen, die niemand benutzt
pnpm build                                            # bauen, nach build/
pnpm start                                            # das gebaute Ergebnis starten, auf http://localhost:3000
pnpm abgleich                                         # prüfen, ob die simulierte Fellow tut, was der Abgleich erwartet
pnpm messen                                           # die vier Grenzwerte messen, dauert einige Minuten
pnpm messen Ruckler                                   # nur die Stellen messen, deren Name die Angabe enthält
pnpm umrisse                                          # Umrisse und Weltkarte neu zeichnen, aus Natural Earth und der Landeskunde
```

## Testpult

Unter `/testpult` lädt `pnpm dev` fertige Beispielstände und zeigt alle Figuren in allen Stimmungen. Laden ersetzt ohne Nachfrage alles in der Datei aus `DATENBANK_PFAD`. Ohne eigene Angabe benutzt auch `pnpm start` diese Datei.

Der Abschnitt „Waage“ spielt die Kurven aus `src/lib/waage/kurven/` ab, als kämen sie von einer echten Waage. „Anhalten“ schließt wieder die echte an.

Der Abschnitt „Fellow“ schaltet Fehler der simulierten Fellow ein und zeigt, was die App davon merkt. Dafür läuft `pnpm fellow` daneben.

Ein neues Modul ergänzt seine Beispiele in `src/testpult/laden.ts`, und zwar nur über die Aufrufe der Module. Allein „Alte Getränke“ setzt Namen per SQL, denn die Module schreiben sie nicht mehr. Was der Stand dann enthält, steht in `src/testpult/beispielstaende.ts`. Zeiten rechnest du relativ zu jetzt und reichst sie in die Aufrufe hinein, denn feste Zeiten veralten.

Der Build enthält das Testpult nicht. Nach `pnpm build` findet dieser Befehl nichts:

```sh
grep -ril testpult build
```

## Küchengerät

Damit sich die Waage nach dem Einschalten von selbst verbindet, braucht das Gerät in der Küche einmal diese Einrichtung. Die Angaben gelten für Chrome und Edge 159, Stand Dezember 2026.

1. Nimm Chrome am Mac oder auf Android, dort [ab Android 10](https://github.com/chromium/chromium/blob/159.0.8154.113/build/config/android/config.gni#L63).
2. Erlaub Chrome im System Bluetooth: [am Mac](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/bluetooth_adapter_mac.mm#L411) in den Systemeinstellungen unter „Datenschutz & Sicherheit“, [auf Android](https://github.com/chromium/chromium/blob/159.0.8154.113/device/bluetooth/android/java/src/org/chromium/device/bluetooth/ChromeBluetoothAdapter.java#L275) ab Version 12 „Geräte in der Nähe“, bei 10 und 11 den genauen Standort, und der Standortdienst muss an sein.
3. Öffne `chrome://flags/#enable-web-bluetooth-new-permissions-backend`, wähl „Enabled“ und starte Chrome neu. Chrome 159 hat die Einstellung [für Mac und Android](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/about_flags.cc#L5844) und [merkt sich damit die Waage](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/flag_descriptions.h#L5111).
4. Öffne die App an der Adresse des Servers, mit HTTPS, denn [ohne gibt es kein Bluetooth](https://bluetooth.spec.whatwg.org/). Schalte die Waage ein und tipp einmal auf „Waage auswählen“.

Danach verbindet sie sich von selbst, auch nach einem Neuladen, einer neuen Version der App und einem Neustart von Chrome. Gemessen ist das mit Chrome 159 am Mac ([Neuladen](https://github.com/giangnguyen1992/coffee-suite/issues/12), [Neustart](https://github.com/giangnguyen1992/coffee-suite/issues/39)), für Android steht es bisher nur [im Quellcode](https://github.com/chromium/chromium/blob/159.0.8154.113/components/content_settings/core/browser/website_settings_registry.cc#L217). Chrome 159 sucht die Waage nur, solange die Seite [sichtbar ist und den Fokus hat](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/web_bluetooth_service_impl.cc#L643).

Die Auswahl gilt in Chrome 159 [je Adresse und Chrome-Profil](https://github.com/chromium/chromium/blob/159.0.8154.113/components/permissions/contexts/bluetooth_chooser_context.cc). `localhost` und [Inkognito](https://github.com/chromium/chromium/blob/159.0.8154.113/components/content_settings/core/browser/website_settings_registry.cc#L217) fragen also für sich. Wer die Website-Einstellungen löscht, [löscht auch die Auswahl](https://github.com/chromium/chromium/blob/159.0.8154.113/components/browsing_data/content/browsing_data_helper.cc#L167).

Fragt die App trotzdem nach der Waage, steht der Grund im Satz daneben:

| Satz in der App | Was fehlt |
|---|---|
| „Dieser Browser findet die Waage nicht von selbst wieder.“ | Die Einstellung aus Schritt 3. Ohne sie [fehlen Chrome und Edge 159 die Funktionen](https://github.com/chromium/chromium/blob/159.0.8154.113/third_party/blink/renderer/platform/runtime_enabled_features.json5#L7726), mit denen die App die Waage wiederfindet. Sie fragt dann nach jedem Neuladen und wenn die Waage 30 s fort war. |
| „Dieser Browser kennt die Waage nicht.“ | Die Auswahl aus Schritt 4. Kommt der Satz immer wieder, werden die Website-Einstellungen gelöscht, oder es ist nur `#enable-experimental-web-platform-features` an. Das reicht nicht, denn damit [speichert Chrome 159 die Auswahl nicht](https://github.com/chromium/chromium/blob/159.0.8154.113/content/browser/bluetooth/web_bluetooth_service_impl.cc#L1952). |

Edge 159 hat die Einstellung [nicht in seiner Liste](https://github.com/giangnguyen1992/coffee-suite/issues/12). Safari kann bis heute in keiner Version [Web Bluetooth](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API#browser_compatibility), und WebKit [hat den Wunsch danach abgelehnt](https://bugs.webkit.org/show_bug.cgi?id=101034). Ein iPad taugt deshalb nicht als Küchengerät für die Waage.

Die Einstellung ist ein Versuch von Chrome und kann mit einer späteren Version wegfallen, vorgemerkt ist das [für Chrome 166](https://github.com/chromium/chromium/blob/159.0.8154.113/chrome/browser/flag-metadata.json#L4838). Die Liste der ausgewählten Geräte (`getDevices`) soll es [ab Chrome 169](https://chromestatus.com/feature/4797798639730688) ohne sie geben. Das ist geplant, nicht zugesagt.

## Abgleich

Der Abgleich führt dieselben acht Prüfungen gegen die simulierte und gegen die echte Fellow aus. `pnpm abgleich` startet dafür eine eigene simulierte und braucht keine Variable. Bei einer Abweichung endet er mit Exit-Code 1.

```sh
pnpm abgleich --echt    # gegen die echte Fellow, nur von Giang
```

Gegen die echte läuft er vor der ersten Version und danach nur, wenn etwas nicht geht oder die Maschine ein Update bekam. Er legt ein Testprofil an, ändert es, schaltet kurz um, stellt das vorher aktive Profil wieder her und löscht das Testprofil, auch nach einem Fehler oder Strg+C. Währenddessen tippt niemand ein Getränk an.

Die Zugangsdaten kommen aus einer `.env` außerhalb des Repos, ihr Ordner steht in `src/abgleich/starten.ts`. Vor dem ersten Mal prüfst du, ob dort die Namen `FELLOW_EMAIL` und `FELLOW_PASSWORT` stehen. Heißen sie dort anders, trag sie unter diesen Namen nach.

## Messen

`pnpm messen` baut die App mit Testpult nach `.svelte-kit/messen` und misst sie in Google Chrome, mit sechsfach gedrosseltem Prozessor, eigener Datenbank und eigener simulierter Fellow. Ein gerissener Grenzwert endet mit Exit-Code 1. Neue Seiten ergänzen ihren Messpunkt in `messen/messpunkte.ts`.

Auf einem Rechner läuft immer nur eine Messung, auch über mehrere Worktrees hinweg. Eine zweite sagt, auf welche sie wartet, und baut und misst danach von selbst. Port 4370 dient dabei als Sperre.

Mit einer Angabe misst der Befehl nur die Stellen, deren Name sie enthält, und nennt am Ende ihre Zahl. Der Name besteht aus Grenzwert und Stelle, etwa „Ruckler: Verschieben der Weltkarte“. Groß- und Kleinschreibung zählen nicht. Passt keine Stelle, listet er alle Namen.

```sh
pnpm messen Ruckler                      # alle Stellen eines Grenzwerts
pnpm messen Verschieben der Weltkarte    # eine Stelle, unter jedem Grenzwert, der sie misst
```

## Betrieb

Wie man deployt, eine Kopie zurückspielt und den Server einrichtet, steht in [`betrieb/README.md`](betrieb/README.md).

## Umgebung

| Variable | Gilt für | Sonst |
|---|---|---|
| `PORT` | `pnpm dev` und `pnpm start` | 5173 und 3000 |
| `PLAYWRIGHT_PORT` | den Server, den `pnpm test:e2e` startet, seine simulierte Fellow läuft auf dem Port danach | 4173 |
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

## Claude verbinden

Claude liest Bohnzo über den MCP-Server unter `/mcp`, trägt dort ein, was jemand sagt, und legt Vorschläge ab. Claude Code verbindest du so mit `pnpm dev`:

```sh
claude mcp add --transport http bohnzo http://localhost:5173/mcp --header "Authorization: Bearer <MCP_SCHLUESSEL>"
```

In der Claude-App legst du einen eigenen Connector mit der Adresse `https://bohnzo.giangnguyen.de/mcp` an. Je nach Dialog trägst du den Schlüssel anders ein:

- Unter „API key“ wählst du „Authorization: Bearer“ und gibst nur den Schlüssel ein.
- Unter „Request headers“ heißt der Header `Authorization`, und vor den Schlüssel gehört `Bearer `.
