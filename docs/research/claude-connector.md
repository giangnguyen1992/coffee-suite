# Claude-Connector: Zugang und Transport

Recherche zu Ticket #6, Stand 22.12.2026. Nur Primärquellen. Das Dokument liefert Fakten und entscheidet nichts.

**[Vermutung]** = eigene Schlussfolgerung, nicht dokumentiert. **[Test]** = selbst ausprobiert, siehe „Eigener Test“.

## Antwort

- **Foto:** Nein. Ein Custom Connector bekommt aus dem Chat keine Dateien, in keiner Claude-App. Claude kann nur die abgelesenen Daten übergeben. Dateiübertragung gibt es nur für Connectors aus dem öffentlichen Verzeichnis. Umgekehrt geht es: Ein Tool darf Claude ein Bild zurückgeben, die App könnte also das Foto besitzen und Claude es dort lesen.
- **Zugang:** Ein fester Schlüssel im Header reicht. Er gilt auf Free, Pro und Max. Eingetragen wird er einmal im Web, danach ist der Connector auch in Desktop, Handy-App und Claude Code verfügbar. OAuth ist nicht nötig.
- **Transport:** Streamable HTTP. Das läuft zustandslos als `+server.ts` mit `adapter-node` hinter Caddy **[Test]**. Passend ist `createMcpHandler` aus `@modelcontextprotocol/server` 2.x, es arbeitet direkt mit `Request` und `Response`.
- **Grenzen:** 240 s pro Aufruf und rund 150.000 Zeichen pro Antwort in claude.ai und Desktop, 25.000 Tokens in Claude Code.
- **Rückfragen:** Im Modus „Auto“, der sich auf Pro und Max als Standard verbreitet, laufen schreibende Tools meist ohne Rückfrage. Wer immer gefragt werden will, stellt das Tool auf „Always ask“.

## 1. Zugang mit festem Schlüssel

- `static_headers` gibt es für Custom Connectors auf Free, Pro, Max, Ultra, Team und Enterprise ([Authentication][auth]). Auf Free ist nur ein Custom Connector erlaubt ([Add a connector][add]).
- Claude speichert den Wert, zeigt ihn nicht mehr an und schickt ihn bei jeder Anfrage mit ([request headers][hdr]).
- Im Dialog wählt man „API key“ und unter „Send as“ den Header. „Authorization: Bearer“ ergänzt `Bearer ` selbst. In der anderen Dialogform („Request headers“) muss `Bearer ` mit eingetippt werden ([request headers][hdr], [Hilfe-Artikel][custom]).
- Ohne Freigabe gehen Standardnamen wie `authorization`, `x-api-key` und `x-auth-token`. Andere Namen muss Anthropic genehmigen. Es sind höchstens vier Header möglich ([request headers][hdr]).
- Der Schlüssel darf nicht in der URL stehen ([Authentication][auth]).

### Was das je Oberfläche heißt

| Oberfläche | Geht das? | Beleg |
| - | - | - |
| Web | Ja, hier wird der Connector angelegt | [Add a connector][add] |
| Desktop | Ja, die Verbindung läuft trotzdem über Anthropics Server | [Hilfe-Artikel][custom] |
| Handy-App | Ja, Remote-Connectors sind dort nutzbar | [Where connectors work][where] |
| Claude Code | Ja, auf zwei Wegen (siehe unten) | [MCP in Claude Code][ccmcp] |

Alle Oberflächen nutzen laut Anthropic dieselbe Technik für die Anmeldung ([Authentication][auth]). Einen Satz, der `static_headers` ausdrücklich für die Handy-App nennt, gibt es nicht. Das Anlegen ist nur für das Web beschrieben.

Claude Code bekommt den Server auf zwei Wegen:

1. Connectors aus claude.ai erscheinen automatisch, wenn man mit dem Claude-Abo angemeldet ist. Ist `ANTHROPIC_API_KEY` gesetzt, werden sie nicht geladen ([Use MCP servers from claude.ai][ccconn]).
2. Direkt, dann verbindet sich der eigene Rechner statt Anthropic: `claude mcp add --transport http <name> <url> --header "Authorization: Bearer …"` ([MCP in Claude Code][ccmcp]). Zeigen beide auf dieselbe URL, gewinnt dieser Eintrag. Mit diesem Weg lässt sich der Server auch lokal auf `localhost` testen ([Quickstart][quick]).

### Grenzen gegenüber OAuth

| | Fester Schlüssel | OAuth |
| - | - | - |
| Aufwand am Server | Einen Header vergleichen | Discovery-Dokumente, `401` mit `WWW-Authenticate`, PKCE S256, Token-Endpunkt mit Erneuerung, Registrierung per CIMD oder DCR ([Authentication][auth]) |
| Wer ruft auf? | Der Server sieht nur den Schlüssel, keine Person | Jede Person meldet sich selbst an |
| Schlüssel wechseln | Connector entfernen und neu anlegen, Ändern geht nicht ([Add a connector][add]) | Tokens erneuern sich selbst |

Folgen für die App:

- Welche **Person** gemeint ist, muss als Parameter ins Tool. Bei „mein letzter Shot“ weiß der Server sonst nicht, wer spricht.
- Auf Free, Pro und Max legt jeder den Connector im eigenen Konto an. Ein eigener Schlüssel je Claude-Konto wäre deshalb möglich, dann wüsste der Server doch, wer fragt **[Vermutung]**.
- Ein `client_credentials`-Ablauf ohne Anmeldung wird nicht unterstützt ([Authentication][auth]). Ein „kleines OAuth“ ohne Login-Seite gibt es also nicht.

### Netz

- Claude verbindet sich aus Anthropics Rechenzentrum, auch bei Desktop und Handy. Der Server muss öffentlich auf Port 443 erreichbar sein und einen `A`-Record haben, nur IPv6 reicht nicht ([Hilfe-Artikel][custom], [Troubleshooting][trouble]).
- Leitet die URL auf einen anderen Host um, fällt der `Authorization`-Header weg ([Troubleshooting][trouble]).
- Connectors kommen aus `160.79.104.0/21` oder `153.61.216.0/21`. Alle Anthropic-Kunden teilen sich diese Adressen. Als zusätzlicher Filter taugen sie, als einziger Schutz nicht ([IP addresses][ip]). Der direkte Weg aus Claude Code käme von der eigenen IP und würde von so einem Filter blockiert **[Vermutung]**.

## 2. Foto aus dem Chat

### Belegt: Dateien gehen nur an Connectors aus dem Verzeichnis

- „Custom connectors and MCP servers you add yourself don't work with file transfers“ ([Hilfe-Artikel Dateien][files-help]).
- Die Entwickler-Doku sagt dasselbe: für Custom Connectors „Not available“ ([Vergleich][dvc]). Ist der Connector nicht gelistet, schickt Claude keine Dateien, und der Server bekommt keine Fehlermeldung ([File uploads][files]).
- Der Weg über das Verzeichnis passt schlecht zu einer privaten App. Er verlangt Prüfung durch Anthropic, öffentliche Doku, Datenschutzseite und freigegebene Hosts ([Submission][submit], [File uploads][files]). Der Server darf außerdem nur eigene APIs oder erlaubte fremde ansprechen ([Checklist][review]), die inoffizielle Fellow-API wäre dort ein Problem **[Vermutung]**. Die Erweiterung selbst ist experimentell ([Entwurf][ext]).

### Warum Base64 als Text kein Ausweg ist

- Tools werden vom Modell aufgerufen, es schreibt die Argumente selbst ([MCP Tools][mcptools]). Claude sieht ein Bild als Bildkacheln und kann keine Bilder ausgeben ([Vision][vision]). Die Originalbytes kann es also nicht abschreiben **[Vermutung]**.
- Selbst wenn Claude die Datei in seiner Sandbox kodiert: 200 KB Foto sind rund 267.000 Zeichen, die das Modell als Argument ausgeben müsste. Das ist nicht praktikabel **[Vermutung]**.

### Wege, die den Bohnenkatalog trotzdem möglich machen

| Weg | Ablauf | Stand |
| - | - | - |
| A. Foto zuerst in die App | Foto in der App hochladen. Claude ruft ein Tool auf, das das Bild zurückgibt, liest ab und speichert die Bohne. Nur ein Foto, ein Upload | Bilder als Tool-Ergebnis sind unterstützt ([Build][build]). Ob und wie die 150.000 Zeichen für Bilder zählen, ist nicht dokumentiert. Bild also verkleinern |
| B. Foto zweimal | Foto im Chat, Claude legt die Bohne an und nennt den Link zur Bohnenseite. Dort lädt man das Foto hoch, auch das am iPhone freigestellte | Braucht nur Text und einen normalen Upload. Am wenigsten Risiko |
| C. Link im Tool-Aufruf | Wie B, aber Claude zeigt den Upload-Link während des Aufrufs (Elicitation) | Geht laut Doku im Chat auf Web, Desktop und Handy, nur mit MCP 2026-07-28, etwa 90 s Zeit ([Elicitation][elicit]) |
| D. Upload aus Claudes Sandbox | Tool liefert einen Einmal-Link, Claude lädt das Foto per Shell hoch | Eigene Domains lassen sich unter „Allowed websites“ freigeben ([Network access][net]). Beschrieben ist das für Cowork-Aufgaben am Rechner. Ob das Chat-Foto dort als Datei liegt und ob es am Handy geht, ist offen |
| E. Eigene Oberfläche im Chat (MCP App) | Ein kleines Formular im Chat nimmt das Foto an | Auf Android keine Kamera, bei Custom Connectors soll man ohne Kamera planen ([Design][mcpapp], [Device features][device]). Dateiauswahl ist nicht dokumentiert |

In Claude Code am Mac liegt das Foto als Datei vor. Dort kann Claude es per Shell an einen Upload-Endpunkt der App schicken, ganz ohne MCP **[Vermutung]**.

Bei jedem Upload über SvelteKit gilt: `adapter-node` nimmt standardmäßig nur 512 KB an. Für Fotos muss `BODY_SIZE_LIMIT` hoch ([adapter-node][node]).

## 3. Transport

### Was Claude verlangt

- Streamable HTTP. Das alte HTTP+SSE geht noch, läuft aber aus ([Build][build]).
- MCP 2026-07-28 kennt keine Sitzungen und keinen GET-Stream mehr. Jede Nachricht ist ein eigener POST, die Antwort ist JSON oder ein SSE-Strom ([Streamable HTTP][http]). Zustandslos ist damit der Normalfall.
- Beide Generationen bedienen: Manche Claude-Verbindungen nutzen weiter den alten `initialize`-Ablauf ([Elicitation][elicit]).
- Nicht unterstützt: Resource Subscriptions und Sampling ([Build][build]). Der Server kann Claude also nicht von sich aus anstoßen.

### Welche SDK-Klasse

| Paket | Klasse | Bemerkung |
| - | - | - |
| `@modelcontextprotocol/server` 2.6.0 | `createMcpHandler(factory)`, dann `handler.fetch(request)` | Nimmt `Request`, gibt `Response`. Baut pro Anfrage einen frischen Server und bedient alte und neue Clients ([Serve over HTTP][sdkhttp], [Legacy clients][sdklegacy]) |
| `@modelcontextprotocol/sdk` 1.32.3 | `WebStandardStreamableHTTPServerTransport` | Arbeitet auch mit Web-Standards ([Quelle][sdkv1]), kennt aber nur bis 2025-11-25, also kein Weg C ([Elicitation][elicit]) |

### Als Route in SvelteKit

`+server.ts` bekommt einen Web-`Request` und gibt eine `Response` zurück ([Routing][routing]). Das passt ohne Adapter zusammen. Der Kern aus dem Test:

```ts
// src/routes/mcp/+server.ts
const handler = createMcpHandler(() => buildServer());
export const POST = ({ request }) =>
	isAuthorized(request) ? handler.fetch(request) : new Response(null, { status: 401 });
```

Zu beachten:

- Der Handler prüft weder Schlüssel noch `Host` noch `Origin` ([Serve over HTTP][sdkhttp]). Die Spezifikation verlangt die Prüfung von `Origin` ([Streamable HTTP][http]). Helfer: `requireBearerAuth`, `hostHeaderValidationResponse`, `originValidationResponse` ([Web-Standard][sdkweb], [Beispiel][sdkbearer]).
- Muster im Essensplaner: `POST /api/cookidoo/sync` vergleicht den Schlüssel mit `timingSafeEqual` und ist in `hooks.server.ts` über `PUBLIC_PATHS` von der Umleitung zum Login ausgenommen.
- Zwei Größengrenzen: 512 KB von `adapter-node`, 4 MiB vom SDK. Für Text reicht beides.

### Hinter Caddy

- Das Caddyfile des Essensplaners (`reverse_proxy` und `encode zstd gzip`) funktioniert unverändert **[Test]**.
- Caddy reicht `text/event-stream` sofort durch und hat beim Lesen vom Backend kein Zeitlimit ([reverse_proxy][caddy]).

### Eigener Test

Wegwerf-Projekt außerhalb des Repos: SvelteKit 3.6.0, `adapter-node` 6.0.8, `@modelcontextprotocol/server` 2.6.0, gebaut und mit `node build` gestartet, davor `caddy:2.8` in Docker.

| Prüfung | Ergebnis |
| - | - |
| Ohne Schlüssel | `401`, direkt und über Caddy |
| Tool-Aufruf nach altem Ablauf und nach 2026-07-28 | `200`, direkt und über Caddy |
| `initialize` und `server/discover` | `200`, nur direkt geprüft |
| 700 KB Body | `400`, mit `BODY_SIZE_LIMIT=2M` dann `200` |

Nicht getestet: eine echte Verbindung aus Claude, TLS und lange SSE-Ströme.

## 4. Grenzen

| Grenze | claude.ai und Desktop | Claude Code |
| - | - | - |
| Dauer eines Aufrufs | 240 s | Ohne Einstellung etwa 28 h, aber 60 s bis zum Beginn der Antwort und Abbruch nach 5 min Stille |
| Größe der Antwort | rund 150.000 Zeichen | 25.000 Tokens. Text über 50.000 Zeichen landet in einer Datei |
| Beschreibung eines Tools | nicht dokumentiert | 4.096 Zeichen, bei Tool-Suche 16.384 |

Quellen: [Build][build], [MCP in Claude Code][ccmcp]. Für die Handy-App nennt die Doku keine eigenen Werte.

### Rückfragen vor schreibenden Tools

| Modus | Always allow | Needs approval | Always ask | Blocked |
| - | - | - | - | - |
| Manual | läuft | fragt | fragt | gesperrt |
| Auto | läuft, außer bei `destructiveHint` | läuft, außer eine Prüfung schlägt an | fragt | gesperrt |

- Quelle: [Use Cowork safely][safety]. Neue Chats starten auf Pro und Max meist in Auto. „Always ask“ gibt es noch nicht in jedem Konto.
- Der Server steuert das mit `readOnlyHint` und `destructiveHint`. Claude *kann* diese Hinweise nutzen, garantiert ist es nicht ([Checklist][review]).
- Nur in Claude Code erzwingt `_meta["anthropic/requiresUserInteraction"]: true` eine Rückfrage bei jedem Aufruf ([MCP in Claude Code][ccmcp]).
- Schutz vor falschen Werten gehört deshalb in den Server, etwa die Prüfung der erlaubten Maschinenwerte **[Vermutung]**. Rezeptversionen, die nie überschrieben werden, helfen dabei.

## 5. Empfehlungen für Tools

- **Wenige Tools entlang der Aufgabe**, nicht eins pro Endpunkt. Beispiel von Anthropic: `get_customer_context` statt drei einzelner Abfragen ([Writing tools][tools]). Übertragen wäre das ein Tool, das den letzten Shot samt Rezeptversion, Bohne und Vergleichs-Shot liefert **[Vermutung]**.
- **Lesen und Schreiben trennen.** Für das Verzeichnis ist das Pflicht ([Checklist][review]). Hier lohnt es sich, weil Freigaben pro Tool gelten. Innerhalb von Schreiben darf man bündeln, „Define tools“ rät dazu mit einem `action`-Parameter ([Define tools][define]).
- **Ausführlich beschreiben:** was das Tool tut, wann man es nutzt und wann nicht, was jeder Parameter bedeutet. Mindestens drei bis vier Sätze ([Define tools][define]). Das Wichtigste an den Anfang ([MCP in Claude Code][ccmcp]).
- **Eindeutige Namen** für Parameter, etwa `person_id` statt `person`, und ein gemeinsames Präfix ([Writing tools][tools]).
- **Knappe Antworten** mit sprechenden Bezeichnungen. Lange Listen filtern oder seitenweise liefern ([Writing tools][tools]). Eine Gewichtskurve mit rund 300 Punkten besser zusammenfassen **[Vermutung]**.
- **Fehler, die weiterhelfen:** sagen, was falsch war und welcher Wert erlaubt ist ([Writing tools][tools]).
- **Server-Anweisungen** (`instructions`) sagen Claude, wann es nach den Tools suchen soll ([MCP in Claude Code][ccmcp]).
- **Mit echten Aufgaben testen** und die Beschreibungen danach nachbessern ([Writing tools][tools]). Der [MCP Inspector][inspector] prüft den Server ohne Claude, das Claude-Code-Plugin [`mcp-server-dev`][plugin] führt durch den Bau.

## Offen

- Liegt ein Chat-Foto als Datei in Claudes Sandbox, und darf die Sandbox am Handy an eine eigene Domain senden (Weg D)?
- Wie zählt ein Bild im Tool-Ergebnis gegen die 150.000 Zeichen (Weg A)?
- Lässt sich der Connector auch in der Handy-App anlegen? Für die Nutzung reicht das Web.
- Hat Giangs Konto schon „Always ask“ und den Modus „Auto“?

Alle vier Punkte klärt ein kurzer Versuch mit einem echten Connector.

[auth]: https://claude.com/docs/connectors/building/authentication.md
[add]: https://claude.com/docs/connectors/custom/add-unlisted.md
[hdr]: https://claude.com/docs/connectors/custom/add-unlisted.md#authenticate-with-request-headers
[custom]: https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
[where]: https://claude.com/docs/connectors/getting-started.md#where-connectors-work
[ccmcp]: https://code.claude.com/docs/en/mcp.md
[ccconn]: https://code.claude.com/docs/en/mcp#use-mcp-servers-from-claude-ai
[quick]: https://claude.com/docs/connectors/building/quickstart.md
[trouble]: https://claude.com/docs/connectors/building/troubleshooting.md
[ip]: https://platform.claude.com/docs/en/api/ip-addresses
[files]: https://claude.com/docs/connectors/building/files.md
[files-help]: https://support.claude.com/en/articles/18534325-send-files-to-connected-apps-and-save-files-from-them
[dvc]: https://claude.com/docs/connectors/building/directory-vs-custom.md
[submit]: https://claude.com/docs/connectors/building/submission.md
[review]: https://claude.com/docs/connectors/building/review-criteria.md
[ext]: https://github.com/modelcontextprotocol/experimental-ext-file-uploads
[mcptools]: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
[vision]: https://platform.claude.com/docs/en/build-with-claude/vision
[build]: https://claude.com/docs/connectors/building/index.md
[elicit]: https://claude.com/docs/connectors/building/elicitation.md
[net]: https://claude.com/docs/cowork/guide/network-access.md
[mcpapp]: https://claude.com/docs/connectors/building/mcp-apps/design-guidelines.md
[device]: https://claude.com/docs/connectors/building/mcp-apps/embedded-sites.md#device-features-in-views-that-embed-sites
[node]: https://svelte.dev/docs/kit/adapter-node
[http]: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
[sdkhttp]: https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/http.md
[sdklegacy]: https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/legacy-clients.md
[sdkweb]: https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/web-standard.md
[sdkbearer]: https://github.com/modelcontextprotocol/typescript-sdk/blob/main/examples/bearer-auth-web/server.ts
[sdkv1]: https://unpkg.com/@modelcontextprotocol/sdk@1.32.3/dist/esm/server/webStandardStreamableHttp.d.ts
[routing]: https://svelte.dev/docs/kit/routing#server
[caddy]: https://caddyserver.com/docs/caddyfile/directives/reverse_proxy
[safety]: https://claude.com/docs/cowork/safety.md
[tools]: https://www.anthropic.com/engineering/writing-tools-for-agents
[define]: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
[inspector]: https://modelcontextprotocol.io/docs/tools/inspector
[plugin]: https://github.com/anthropics/claude-plugins-official/tree/main/plugins/mcp-server-dev
