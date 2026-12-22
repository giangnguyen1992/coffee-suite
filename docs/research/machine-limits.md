# Startwerte und Grenzen der Fellow Espresso Series 1

Recherche zu [Ticket #5](https://github.com/giangnguyen1992/coffee-suite/issues/5), Stand 22.12.2026. Nur gelesen, nichts an der Maschine oder der Fellow-Cloud ausprobiert.

## Antwort

- **Harte Grenzen aus Fellows Hilfe:** 50 bis 94 °C, höchstens 9 bar. Alles andere stammt aus Mousetail, das die Werte in der Fellow-App abgelesen hat, oder aus Fehlermeldungen der API.
- **`fellow-es1` prüft fast nichts:** Nur die drei Vorbrüh-Felder haben Grenzen. Temperatur, Dosis, Verhältnis, Druck, Titel und Notizen lässt das Paket in jeder Größe durch. Die übrigen Grenzen muss unsere App selbst prüfen.
- **Größter Widerspruch:** Laut Mousetail kennt die Fellow-App das Verhältnis nur in 0,5er-Schritten. Fellow veröffentlicht aber Rezepte mit 1:1,7 und 1:2,4 zum Eintippen an der Maschine. Bei 18 g wäre ein halber Schritt gleich 9 g Ertrag.
- **Platz:** Fellow nennt „up to 10 locally stored brew profiles“. Ob Werks- und Drops-Profile mitzählen, steht nirgends.
- **Bedeutung der vier Felder:** `transition` und `decliningTemp` sind weitgehend geklärt, `grindSize` und `adaptive` nicht dokumentiert.
- **Startwerte:** Fellow veröffentlicht drei Röstgrad-Profile, alle mit 18 g: hell 94 °C und 1:2,5, mittel 92 °C und 1:2, dunkel 90 °C und 1:1,5. Mousetail baut darauf auf, startet dunkle Bohnen aber mit 1:2.

## Wie sicher sind die Quellen?

| Kürzel | Bedeutung |
|---|---|
| **Fellow** | Steht auf Fellows eigenen Seiten |
| **API** | Antwort der Fellow-API, von Mousetail dokumentiert |
| **App** | Mousetail schreibt, der Wert sei in der Fellow-App abgelesen. Von uns nicht nachgeprüft |
| **Mousetail** | Eigene Festlegung oder Schätzung von Mousetail |
| **Gerät** | Mit `~/Desktop/fellow-test/test.ts` an Giangs Maschine geschrieben (Firmware 2.4.10, laut Handoff in [#1][karte]) |

Mousetail heißt inzwischen `mvillaj/mousetail-web`. Alle Links zeigen auf Commit `4f44df7`, der auch den Quelltext von `fellow-es1` 0.1.1 enthält. Das installierte Paket hat dieselben Schemas.

## Felder und erlaubte Werte

| Feld | Bedeutung | Erlaubte Werte | Quelle |
|---|---|---|---|
| `title` | Name | `fellow-es1`: beliebiger Text. Mousetail: 1 bis 50 Zeichen | [wire.ts:5][w5], [schemas.ts:200][s200] (Mousetail) |
| `notes` | Beschreibung | `fellow-es1`: beliebiger Text, beim Lesen auch `null` (Gerät). Mousetail: bis 1000 | [wire.ts:6][w6], [schemas.ts:191-192][s192] (Mousetail) |
| `roasterName` | Rösterei | Text, `null` oder weggelassen. Mousetail: bis 100 | [wire.ts:7][w7], [schemas.ts:194-195][s195] (Mousetail) |
| `grindSize` | Unklar, siehe unten | Zahl ohne Grenzen | [wire.ts:8][w8], [schemas.ts:206-207][s207] |
| `dose` | Kaffeemenge in g | `fellow-es1`: jede Zahl. Mousetail: 6 bis 30, Schritt 0,1 | [wire.ts:9][w9], [es1.ts:15-16][e16] (App) |
| `ratio` | Ertrag geteilt durch Dosis | `fellow-es1`: jede Zahl. Mousetail: 1 bis 5, Schritt 0,5. **Widerspruch, siehe unten** | [wire.ts:10][w10], [es1.ts:17-18][e18] (App) |
| `temperature` | Brühtemperatur in °C | 50 bis 94. Mousetail: Schritt 0,01, weil die Maschine °F anzeigt | [Hilfe][h-temp] (Fellow), [es1.ts:8-9][e9] |
| `adaptive` | Unklar, siehe unten | `true` / `false` | [wire.ts:13][w13] |
| `decliningTemp` | Temperatur fällt während des Shots | `"on"` / `"off"` beobachtet, Schema nimmt jeden Text | [wire.ts:14-15][w15] |
| `transition` | Übergang zwischen den Druckstufen | `"smooth"` / `"fast"` beobachtet, Schema nimmt jeden Text | [wire.ts:16-17][w17], [es1.ts:37-40][e40] |
| `preInfusionEnabled` | Vorbrühen an oder aus | `true` / `false` | [wire.ts:18][w18] |
| `preInfusionHoldPressure` | Druck beim Vorbrühen in bar | Ganze Zahl von 1 bis 9. Brüche lehnt die API mit 400 ab | [wire.ts:34-35][w35], [PR 48][pr48] (API) |
| `preInfusionFillFlowRate` | Durchfluss beim Füllen in ml/s | 1 bis 6,5. **Fellows Hilfe nennt 8** | [wire.ts:36][w36], [es1.ts:27][e27] (App), [Hilfe][h-flow] (Fellow) |
| `preInfusionDuration` | Dauer des Vorbrühens in s | 1 bis 120. **Fellows Hilfe: beliebig lange** | [wire.ts:37][w37], [es1.ts:22-24][e24] (App), [Hilfe][h-flow] (Fellow) |
| `infusion[].pressure` | Druck je Stufe in bar | Höchstens 9. Mousetail: 1 bis 9, Schritt 0,1 | [Hilfe][h-temp] (Fellow), [es1.ts:10][e10] |
| `infusion[].duration` | Dauer je Stufe in s | `fellow-es1`: jede Zahl. Mousetail: 1 bis 120, Schritt 1 | [wire.ts:22][w22], [es1.ts:11-12][e12] (App) |
| `infusion` (Anzahl) | Druckstufen nacheinander, jede mit festem Druck | `fellow-es1`: keine Grenze. Mousetail: 1 bis 12 Phasen einschließlich Vorbrühen und Druckabfall | [es1.ts:5][e5], [es1.ts:19][e19] (Mousetail) |
| `rampDownEnabled` | Druckabfall am Ende | `true` / `false` | [wire.ts:23][w23] |
| `rampDownEndPressure` | Zieldruck des Abfalls in bar | Zahl oder `null`. Mousetail: 1 bis 9 | [wire.ts:24][w24], [schemas.ts:165][s165] |
| `rampDownDuration` | Dauer des Abfalls in s | Zahl oder `null`. Mousetail: 1 bis 120 | [wire.ts:25][w25], [es1.ts:11-12][e12] (App) |
| `folder` | Ablage | Zum Schreiben nur `custom` | [wire.ts:58-76][w59] |
| `settingsVersion` | Zeitpunkt des Schreibens in Unix-Sekunden | Pflichtfeld | [wire.ts:27-28][w28] |

Dazu gehört noch:

- **Gesamtdauer:** Fellow nennt kein Limit. Mousetail lässt rechnerisch 1440 s zu, gespeichert wurden in der Fellow-App bisher 361 s ([es1.ts:13-14][e14], [PR 83][pr83]).
- **Vorbrühen aus:** Die drei Vorbrüh-Felder trotzdem mitschicken. Sonst setzt Fellow 3 bar, 4,5 ml/s und 5 s ein ([live.ts:100][l100]).
- **Druckabfall:** Der Startdruck ist nicht einstellbar. Er folgt aus der letzten Druckstufe ([es1.ts:456-457][e457]).
- **Durchfluss:** Nur beim Vorbrühen einstellbar ([es1.ts:20][e20]).
- **Felder der API, nicht schicken:** `id`, `version`, `synced`, `isDefaultProfile`, `createdAt`, `updatedAt`, `deletedAt` ([wire.ts:31][w31], [wire.ts:40-53][w40]).

### Am eigenen Gerät angenommen

`test.ts`, Zeilen 81 bis 104, schreibt: 17 g, Verhältnis 2, 87 °C, `grindSize` 2, `adaptive` false, `decliningTemp` off, `transition` smooth, Vorbrühen 3 bar / 4 ml/s / 6 s, eine Stufe 25 s bei 9 bar, Abfall auf 6 bar in 5 s. Das bestätigt diese Kombination, aber keine Grenze.

## Widersprüche

1. **Schrittweite des Verhältnisses.** Mousetail nennt 0,5 und beruft sich auf die Fellow-App ([es1.ts:17-18][e18], [PR 80][pr80]). Fellow dagegen gibt Rezepte mit [1:1,7][r-mom] und [1:2,4][r-red] an und schreibt dazu, man solle sie von Hand als eigenes Profil an der Maschine eintragen. Ein drittes nennt [1:1,77 als Ideal][r-kafiex]. Mousetails Schema lehnt Zwischenwerte nicht ab, nur der Editor rundet. Wie sich die API verhält, ist unbelegt.
2. **Durchfluss beim Vorbrühen.** Paket und Mousetail: höchstens 6,5 ml/s. Fellows Hilfe: 8 ml/s ([Hilfe][h-flow]).
3. **Dauer des Vorbrühens.** Paket und Mousetail: höchstens 120 s. Fellows Hilfe: so lange man möchte ([Hilfe][h-flow]). Die Hilfe ist vermutlich eine allgemeine Produktaussage und nicht die Grenze der App.
4. **Anzahl der Druckstufen.** Mousetail begrenzt auf 12 Phasen und nennt dafür keine eigene Quelle. Fellow schreibt zur Firmware 2.3.20, dass Profile mit mehr als 6 Infusionsstufen nicht mehr ruckeln oder abstürzen ([Firmware][h-fw]). Mehr als 6 sind also möglich, ein Maximum nennt Fellow nicht.
5. **Dosis.** Mousetail erlaubt 6 bis 30 g. Die mitgelieferten Siebe fassen laut Fellow 18 g, mit etwas Luft rund 19 g ([Erster Shot][h-first]). Einzelne Fellow-Rezepte nutzen trotzdem [20,5 g][r-mom]. Das Feld erlaubt also mehr, als ins Sieb passt.

## Was die vier Felder bedeuten

### `transition`

Belegt: gilt für das ganze Profil, Werte Smooth und Fast, Vorgabe Smooth ([es1.ts:37-40][e40]). Fellow beschreibt ein Fast-Rezept so, dass das Vorbrühen „transitions fast into a full 9-bar infusion“ ([Heat Wave][r-heat]), und ein Smooth-Rezept mit „a smooth transition to 9 bars“ ([Volcán Azul][r-volcan]). Es geht also um den Wechsel von einer Druckstufe zur nächsten: sanft oder sofort. Wie viele Sekunden das ausmacht, veröffentlicht Fellow nicht, und auch Mousetail führt es als ungeprüft ([es1Guide.ts:59][g59]).

### `decliningTemp`

Belegt: ein Schalter, Vorgabe aus. Fellow schreibt zu einem Rezept mit „On“: „declining temp starting at 201°F keeps the back half of the shot nicely tapered“ ([Apple Pie][r-pie]). Die eingestellte Temperatur ist demnach der Startwert, danach fällt sie. Wie stark und wie schnell, steht nirgends. Mousetails Hinweistext ist nach eigener Angabe nur aus dem Namen abgeleitet ([PR 83][pr83]). In den 72 ausgewerteten Fellow-Beiträgen steht der Schalter nur dreimal auf „On“.

### `grindSize`

Nicht dokumentiert. Belegt ist nur:

- Beobachtete Werte liegen zwischen 0 und 2 in Zehntelschritten, alle Werksprofile haben 0 ([live.ts:36-38][l38]).
- Mousetail sendet 2, wenn nichts gesetzt ist, und vermutet einen relativen Versatz ([live.ts:36-38][l38]).
- In Fellows veröffentlichten Rezeptparametern kommt das Feld nicht vor. Den Mahlgrad empfiehlt Fellow getrennt davon, bezogen auf die Mühle.

**Eigene Vermutung:** Das Feld könnte eine Empfehlung für Fellows Mühle Opus 2 sein. Fellow nennt für Espresso dort Werte wie [1,5][r-pie] oder [0,5 bis 1,4][r-volcan], also denselben Bereich. Dafür gibt es keinen Beleg. Die Series 1 hat keine Mühle, das Feld kann den Mahlgrad der DF64V also nicht einstellen.

### `adaptive`

Nicht dokumentiert. Mousetail hat nur `false` als Vorgabe, bietet den Schalter nicht an und vermutet ein Feld, das Fellow selbst setzt ([live.ts:29-34][l30]). Weder Fellows Hilfe-Center noch die Rezepte nennen es für die Series 1.

## Text und Anzahl der Profile

- **Titel:** 50 Zeichen sind Mousetails Grenze ([ai.ts:107-108][ai108]). Ob Fellow dieselbe hat, steht dort nicht.
- **Notizen:** Fellow veröffentlicht kein Limit. Bekannt ist, dass 542 Zeichen gehen, denn so lang ist der Text des Werksprofils Dark Roast ([live.ts:187-188][l188]). 1000 ist Mousetails eigene Grenze.
- **Zeichensatz:** Nur einfaches ASCII. Andere Zeichen zeigt die Maschine als Kästchen ([wire.ts:78-112][w78]). `toMachineText()` macht aus „ü“ ein „u“ und nicht „ue“, aus „ß“ wird „ss“.
- **Doppelte Namen:** Laut Mousetail erlaubt Fellow zwei Profile mit gleichem Namen ([fellow-drift.ts:123][d123]). Erkennen sollte man ein Profil also an der `id`.
- **Anzahl:** „Aiden and Series 1 supports up to 10 locally stored brew profiles“ ([Onyx Advent 2026][h-onyx]). Das ist die einzige gefundene Angabe zur Series 1. Für den Aiden nennt Fellow an anderer Stelle 14 ([Aiden][h-aiden]), die Zahlen sind also nicht einheitlich. In `fellow-es1`, Mousetail und ha-fellow-espresso fand sich kein Limit.
- **Verlust:** Ein Zurücksetzen auf Werkseinstellungen löscht alle Profile ([Verbindung][h-conn]).

## Startwerte

### Fellow: die Werksprofile

Quelle: [Series 1 Default Profiles][f-default], von Fellow, 04.03.2026. Dosis bei den drei Röstgraden immer 18 g, bei den übrigen nennt der Artikel keine.

| Profil | Temp. | Verhältnis | Vorbrühen | Druck | Abfall |
|---|---|---|---|---|---|
| Light Roast | 94 °C | 1:2,5 | 5 s, 3 bar, 4,5 ml/s | 20 s bei 9 bar | 5 s auf 3 bar |
| Medium Roast | 92 °C | 1:2 | 5 s, 3 bar, 4,5 ml/s | 25 s bei 9 bar | keiner |
| Dark Roast | 90 °C | 1:1,5 | aus | 27 s bei 8 bar | keiner |
| Modern Arc | 92,5 °C | 1:2 | 10 s, 3 bar, 4,5 ml/s | 20 s bei 9 bar | 5 s |
| Classic 9 Bar | 93 °C | 1:2 | aus | 28 s bei 9 bar | keiner |
| Lever | 94 °C | 1:2,5 | 10 s, 3 bar, 3 ml/s | 6 × 5 s, von 9 auf 4 bar | keiner |
| Turbo Shot | 93 °C | 1:3 | aus | 17 s bei 6 bar | keiner |

Fellow empfiehlt, zum Einstellen das Profil passend zum Röstgrad zu nehmen. Medium ist ab Werk aktiv. Ein guter Shot dauert laut Fellow etwa 25 bis 45 s ([Erster Shot][h-first]); die gedruckte Anleitung nennt 25 bis 35 s ([Get To Know You Guide][h-guide], S. 14).

**Fellow Drops:** Zu ihren wöchentlichen Bohnen veröffentlicht Fellow Rezepte. Ausgewertet sind die 130 letzten „Brew Talks“ der Sitemap, 72 davon mit Series-1-Parametern. Eigene Auszählung, automatisch und ohne Gewähr:

- Helle Röstungen (34 Rezepte): meist 1:2,5, fast alle zwischen 197 und 201 °F (92 bis 94 °C).
- Mittlere (12 Rezepte): meist 1:2 bis 1:2,5, meist 200 °F (93 °C).
- Dunkle (4 Rezepte): 1:1,5 bis 1:2, 194 bis 200 °F (90 bis 93 °C).
- Insgesamt genutzt: 18 bis 20,5 g, 1:1 bis 1:3,5, Vorbrühen mit 2 bis 4 bar und 3 bis 4,5 ml/s.

**Mit Milch:** Zu einer dunklen Röstung schreibt Fellow, 1:1,5 eigne sich gut für Milch, pur dürfe es bis 1:2 gehen ([Necessary][r-necessary]). Bei einem 1:3-Rezept empfiehlt Fellow mit Milch 1:2,5 ([Stereoscope][r-stereo]). In beiden Fällen ist die Milchvariante kürzer.

### Mousetail: Logik von `baseline.ts`

Quelle: [baseline.ts:34-210][b34]. Eine feste Regel ohne KI: gleiche Bohne, gleicher Startwert. Eingaben sind Röstgrad, Aufbereitung und Anbauhöhe. Getränk, Person und Alter der Bohne spielen keine Rolle. Laut Autor sind die Zahlen Ermessenssache ([PR 45][pr45]).

1. **Der Röstgrad gibt die Form vor.** Dosis immer 18 g. Ohne Angabe gilt „mittel“.

   | Röstgrad | Temp. | Verhältnis | Verlauf |
   |---|---|---|---|
   | hell | 93,9 °C | 1:2,5 | 10 s Vorbrühen, 9 bar, zuletzt auf 6 bar |
   | mittelhell | 92,8 °C | 1:2,5 | 8 s Vorbrühen, 9 bar, zuletzt auf 6 bar |
   | mittel | 92,2 °C | 1:2 | 5 s Vorbrühen, durchgehend 9 bar |
   | mitteldunkel | 91,1 °C | 1:2 | 6 s Vorbrühen, zwei fallende Stufen (8,5 und 7 bar) |
   | dunkel | 90,0 °C | 1:2 | kein Vorbrühen, zwei fallende Stufen (8 und 6,5 bar) |

2. **Aufbereitung:** Natural, anaerob und experimentell starten 1 °F (rund 0,6 °C) kühler, mit langsamerem Füllen und 2 s mehr Vorbrühen. Dunkle Röstungen bekommen dann ein kurzes Vorbrühen.
3. **Anbauhöhe:** Ab 1800 m 1 °F wärmer und, falls vorhanden, 2 s mehr Vorbrühen. Bis 1200 m 1 °F kühler.
4. **Ausgleich:** Zusätzliches Vorbrühen geht von der ersten Druckstufe ab, die Gesamtzeit bleibt gleich. Höchstens 201 °F.
5. **Immer gleich:** `transition` smooth, `decliningTemp` aus.

**Unterschied zu Fellow:** Dunkel ist bei Mousetail länger (1:2 statt 1:1,5) und fällt im Druck ab. Ursprünglich waren es 1:1,8 ([PR 45][pr45]). Auf 1:2 kam der Wert erst durch das Runden auf halbe Schritte ([PR 80][pr80]). Ein geschmacklicher Grund ist nicht genannt.

## Was sonst auffiel

- **Wann der Shot endet:** Steht „Brew Stop“ auf Volume, stoppt die Maschine nach geschätzter Wassermenge und nutzt dafür den Zielertrag des Profils ([Volumetric Dosing][h-vol], [Nerdy Settings][h-nerdy]). Steht es auf Off, stoppt man von Hand. Späte Stufen laufen deshalb womöglich nie. Umgekehrt begrenzen zu kurze Stufen die Shot-Zeit ([Opus 2][h-opus]).
- **Kalibrieren:** Fellow verlangt für die Mengenkalibrierung eine Firmware „later than version 2.5.15“ ([Volumetric Dosing][h-vol]). Giangs Maschine hatte beim Test 2.4.10.
- **Feedback der Maschine:** „Feiner“ oder „gröber mahlen“ zeigt sie nur, wenn Brew Stop auf Volume steht ([Feedback][h-feedback]).

## Offene Prüfungen am Gerät

1. Verhältnis 1:1,7 und 1:2,3 schreiben. Nimmt die API es an, was zeigen Display und App, was kommt in der Tasse an?
2. Ein elftes eigenes Profil anlegen. Kommt ein Fehler, bleibt `synced` auf `false`, zählen Werks- und Drops-Profile mit?
3. `grindSize` ändern (0, 1, 2). Zeigt die App oder die Maschine das irgendwo an?
4. `adaptive` auf `true`. Nimmt die API es an, ändert sich der Shot?
5. `decliningTemp` und `transition` je an und aus. Ist am Display ein Unterschied zu sehen?
6. Titel mit 51 Zeichen und Notizen mit mehr als 542 Zeichen.
7. Druckstufen mit halben bar (8,5) sowie mehr als 6 Stufen. Mousetail nutzt halbe bar, eine Bestätigung am Gerät fand sich nicht.
8. Vorbrühen mit mehr als 6,5 ml/s oder mehr als 120 s, falls wir das überhaupt brauchen. `fellow-es1` lehnt es vorher ab.
9. Was passiert, wenn alle Stufen abgelaufen sind, der Zielertrag aber noch nicht erreicht ist?

Nicht auswertbar: der Series-1-Thread auf home-barista.com, in dem laut Suchtreffern auch Fellow antwortet. Das Forum sperrt automatische Abrufe.

[karte]: https://github.com/giangnguyen1992/coffee-suite/issues/1
[w5]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L5
[w6]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L6
[w7]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L7
[w8]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L8
[w9]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L9
[w10]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L10
[w13]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L13
[w15]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L14-L15
[w17]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L16-L17
[w18]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L18
[w22]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L22
[w23]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L23
[w24]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L24
[w25]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L25
[w28]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L27-L28
[w31]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L31
[w35]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L34-L35
[w36]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L36
[w37]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L37
[w40]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L40-L53
[w59]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L58-L76
[w78]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/fellow-es1/src/wire.ts#L78-L112
[e5]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L5
[e9]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L8-L9
[e10]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L10
[e12]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L11-L12
[e14]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L13-L14
[e16]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L15-L16
[e18]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L17-L18
[e19]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L19
[e20]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L20
[e24]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L22-L24
[e27]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L27
[e40]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L37-L40
[e457]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/es1.ts#L456-L457
[s165]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/schemas.ts#L165
[s192]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/schemas.ts#L191-L192
[s195]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/schemas.ts#L194-L195
[s200]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/schemas.ts#L200
[s207]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/schemas.ts#L206-L207
[l30]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/server/src/fellow/live.ts#L29-L34
[l38]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/server/src/fellow/live.ts#L36-L38
[l100]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/server/src/fellow/live.ts#L100
[l188]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/server/src/fellow/live.ts#L187-L188
[ai108]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/ai.ts#L107-L108
[b34]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/packages/shared/src/baseline.ts#L34-L210
[g59]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/server/src/lib/es1Guide.ts#L59
[d123]: https://github.com/mvillaj/mousetail-web/blob/4f44df70d0e101f80ccb1a4830f60a22cf9bc8b7/server/src/lib/fellow-drift.ts#L123
[pr45]: https://github.com/mvillaj/mousetail-web/pull/45
[pr48]: https://github.com/mvillaj/mousetail-web/pull/48
[pr80]: https://github.com/mvillaj/mousetail-web/pull/80
[pr83]: https://github.com/mvillaj/mousetail-web/pull/83
[h-temp]: https://help.fellowproducts.com/hc/en-us/articles/36349692275739
[h-flow]: https://help.fellowproducts.com/hc/en-us/articles/36277122579355
[h-fw]: https://help.fellowproducts.com/hc/en-us/articles/41646457316123
[h-first]: https://help.fellowproducts.com/hc/en-us/articles/47232986639515
[h-onyx]: https://help.fellowproducts.com/hc/en-us/articles/58485402159643
[h-aiden]: https://help.fellowproducts.com/hc/en-us/articles/25802723345307
[h-conn]: https://help.fellowproducts.com/hc/en-us/articles/47061851410971
[h-guide]: https://help.fellowproducts.com/hc/en-us/articles/49853624132123
[h-vol]: https://help.fellowproducts.com/hc/en-us/articles/46995762999707
[h-nerdy]: https://help.fellowproducts.com/hc/en-us/articles/47153476469915
[h-opus]: https://help.fellowproducts.com/hc/en-us/articles/56361337841691
[h-feedback]: https://help.fellowproducts.com/hc/en-us/articles/47185116111131
[f-default]: https://fellowproducts.com/blogs/learn/series-1-default-profiles
[r-mom]: https://fellowproducts.com/blogs/brew-talks/fellows-take-on-lights-out-decaf-by-mom-n-em-coffee-roasters-brew-recipe
[r-red]: https://fellowproducts.com/blogs/brew-talks/fellows-take-on-red-brick-blend-by-square-mile-brew-recipe
[r-kafiex]: https://fellowproducts.com/blogs/brew-talks/fellows-take-on-colombia-by-kafiex-brew-recipe
[r-heat]: https://fellowproducts.com/blogs/brew-talks/fellows-take-on-heat-wave-by-resident-coffee-roasters-brew-recipe
[r-volcan]: https://fellowproducts.com/blogs/brew-talks/fellows-take-on-volcan-azul-h1-honey-by-poma-brew-recipe
[r-pie]: https://fellowproducts.com/blogs/brew-talks/fellows-take-on-cherry-pie-by-modcup-and-apple-pie-by-black-white
[r-necessary]: https://fellowproducts.com/blogs/brew-talks/fellows-take-on-necessary-dark-roast-brew-recipe
[r-stereo]: https://fellowproducts.com/blogs/brew-talks/fellows-take-on-colombia-el-diviso-estate-by-stereoscope-brew-recipe
