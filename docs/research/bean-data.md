# Bohnendaten: Quellen und Lizenzen

Recherche zu Ticket #8, Stand 22. Dezember 2026. Die Lizenzteile sind keine Rechtsberatung. Was nicht direkt belegt ist, steht unter „Vermutung“.

## Antwort

- **Open Food Facts (OFF)** ist frei nutzbar und braucht für Abfragen kein Konto. Ein Treffer liefert meist nur Marke, Name, Menge und Foto. Herkunft und Bohnenart fehlen oft, Röstgrad und Geschmack praktisch immer.
- Deutsche **Supermarktkaffees** sind gut vertreten, **kleine Röstereien** kaum. Von 7 Barcodes aus Händlerquellen kannte OFF 3.
- **Loffee Labs** hat die passenden Felder (Röstgrad, Herkunft, Geschmack), aber keinen Barcode. Nötig ist ein API-Schlüssel, die freie Stufe umfasst nur die neuesten 1.000 Bohnen. Der dokumentierte API-Host war am Testtag nicht auflösbar, die Abdeckung deutscher Röstereien blieb deshalb offen.
- **Weitere offene Datensätze** sind für uns zu klein, auf die USA beschränkt oder ohne Lizenz.
- Röstdatum, Öffnungsdatum und Mahlgrad liefert keine Quelle. Sie hängen an der einzelnen Packung oder an der eigenen Mühle.
- **Lizenz:** Bei OFF sind Quellenangabe und Lizenzhinweis Pflicht. Die Weitergabepflicht greift erst bei öffentlicher Nutzung einer abgeleiteten Datenbank.

Das Vorausfüllen per Barcode spart also bei Supermarktware ein paar Eingaben. Bei Spezialitätenkaffee steht auf der Packung mehr als in OFF.

## Welche Quelle liefert welches Feld?

| Unser Feld | Open Food Facts | Loffee Labs (laut Doku) | Shopseite der Rösterei |
|---|---|---|---|
| Rösterei | `brands`, oft Handelsmarke statt Rösterei | `roaster` | ja |
| Name | `product_name` | `roast-name` | ja |
| Röstgrad | kein eigenes Feld gefunden | `degree`, 7 Stufen | teils, im Text |
| Arabica/Robusta | teils in Zutaten oder Kategorie | kein eigenes Feld, nur `variety` | teils, im Text |
| Herkunft | `origins`, selten genauer als das Land | `origin`, `region`, `producer` | meist, im Text |
| Geschmack | kein eigenes Feld gefunden | `tasting`; `tasting-tag` nur bezahlt | meist, im Text |
| Röstdatum | nein | nein, nur `harvest` und `date` (Eintragsdatum) | nein |
| Öffnungsdatum | nein | nein | nein |
| Preis | nicht in OFF, vereinzelt in Open Prices | `price-low`, `price-high` samt Gramm | ja |
| Barcode | ja, ist der Schlüssel | **nein** | selten |
| Mahlgrad | nein | nein | nein |
| Packungsfoto | `image_front_url`, CC BY-SA 3.0 | `image`, nur bezahlt | ja, Rechte bei der Rösterei |

Belege: die Antworten unten, die [Loffee-Doku](https://www.loffeelabs.com/developers/documentation), die [Erklärung der Loffee-Felder](https://loffeelabs.com/bean-base/user-guide). Die Spalte „Shopseite“ beruht auf wenigen Stichproben, zum Beispiel [Villa Betulia von Hoppenworth & Ploch](https://www.hoppenworth-ploch.de/products/villa-betulia-kolumbien).

## Open Food Facts

### Zugang

- Lesen geht ohne Anmeldung, verlangt aber einen eigenen User-Agent der Form `App/Version (Kontakt-E-Mail)`. Schreiben braucht ein Konto ([API-Doku](https://openfoodfacts.github.io/openfoodfacts-server/api/)).
- Grenzen pro IP: 15 Produktabfragen und 10 Suchen pro Minute. Suche bei jedem Tastendruck ist ausdrücklich unerwünscht ([ebd.](https://openfoodfacts.github.io/openfoodfacts-server/api/)).
- v3 ist die aktuelle API, v2 ist veraltet, läuft aber weiter. OFF bittet außerdem, die Nutzung über ein Formular zu melden ([ebd.](https://openfoodfacts.github.io/openfoodfacts-server/api/)).
- Für Richtigkeit und Vollständigkeit gibt es keine Gewähr ([Nutzungsbedingungen](https://world.openfoodfacts.org/terms-of-use)).

### Suche: Kaffee mit Deutschland als Verkaufsland

- [Kategorie `en:coffees`](https://world.openfoodfacts.org/api/v2/search?categories_tags=en:coffees&countries_tags=en:germany&page_size=1): **1.870 Produkte**. Unter den 100 meistgescannten trugen 38 die Kategorie löslicher Kaffee.
- [Kategorie `en:coffee-beans`](https://world.openfoodfacts.org/api/v2/search?categories_tags=en:coffee-beans&countries_tags=en:germany&page_size=1): **307 Produkte**.

Die 100 meistgescannten Produkte aus `en:coffee-beans`, selbst ausgezählt:

| Angabe | vorhanden |
|---|---|
| Foto der Vorderseite | 99 |
| Marke | 97 |
| Menge | 96 |
| Name | 95 |
| Zutatentext (oft nur „Kaffeebohnen“) | 72 |
| Herkunft, irgendein Eintrag | 20 |
| davon ein oder mehrere Anbauländer | 6 |
| Hinweis auf Arabica oder Robusta | 16 |
| Röstgrad, per Stichwortsuche | 0 |

Übrige Herkunftseinträge lauten etwa „Non European Union“ oder „Germany“. Die Kategorie enthält auch Fehler: Nesquik-Frühstücksflocken, einen „Salad cheese“ und löslichen Kaffee. Die Auswahl nach Scans bevorzugt bekannte Marken, der Rest ist vermutlich dünner gepflegt.

### Suche: deutsche Röstereien

Eine Suche in `en:coffees` über 28 Markenschreibweisen ergab **15 Produkte von 7 Marken**:

- **Treffer:** The Barn (4), Gorilla (3), Merchant & Friends (2), Martermühle (2), Speicherstadt (2), Coffee Circle (1), Solino (1). Zwei Einträge von The Barn heißen „Test Roast“.
- **Kein Treffer:** unter anderem 19grams, Elbgold, Bonanza, Five Elephant, Hoppenworth & Ploch, Supremo, Röststätte und Quijote.

Die Suche unterschätzt den Bestand: Sie findet nur exakt passende Markennamen mit gesetzter Kategorie. Der zweite Coffee-Circle-Eintrag unten fehlt darin, weil er keine Kategorie hat.

### Beispielabfragen mit echten Barcodes

Aufruf: `GET https://world.openfoodfacts.org/api/v3/product/{barcode}`

**Barcodes aus Händlerquellen, also unabhängig von OFF gewählt: 3 von 7 gefunden**

| Barcode | Kaffee, Fundstelle des Codes | Antwort von OFF |
|---|---|---|
| [4260080692762](https://world.openfoodfacts.org/api/v3/product/4260080692762) | 19grams No. 34 China, [Shop](https://19grams.coffee/products/no-34-china-espresso.js) | 404 |
| [4260080692786](https://world.openfoodfacts.org/api/v3/product/4260080692786) | 19grams Wilder Garcia, [Shop](https://19grams.coffee/products/wilder-garcia-peru-filter.js) | 404 |
| [4260113430163](https://world.openfoodfacts.org/api/v3/product/4260113430163) | Supremo El Capitan, [Händler](https://vonaristo.com/Getraenke/Kaffee/Espresso/Supremo-Espresso-El-Capitan-ganze-Bohne-250g::3094.html) | 404 |
| [4260763041429](https://world.openfoodfacts.org/api/v3/product/4260763041429) | NO COFFEE Espresso Decaf, [dm](https://www.dm.de/p/d/3165923/no-coffee-espresso-premium-decaf-gemahlen) | 404 |
| [4260275180098](https://world.openfoodfacts.org/api/v3/product/4260275180098) | Coffee Circle Bio-Espresso, [Codecheck](https://www.codecheck.info/getraenke/kaffee/espressobohnen/ean_4260275180098/id_9779137/Coffee_Circle_100_Bio_Espresso_1_kg_ganze_Bohne_aus_aethiopischen_Waldgaerten.pro) | „Espressobohnen“, Marke, 1 kg, Bio, Foto. Keine Herkunft |
| [4260614530218](https://world.openfoodfacts.org/api/v3/product/4260614530218) | earlybird Espresso, [dm](https://www.dm.de/earlybird-coffee-espresso-gemahlen-p4260614530218.html) | „Espresso“, Bio, Foto. **Keine Marke**, keine Menge |
| [4066447522501](https://world.openfoodfacts.org/api/v3/product/4066447522501) | dmBio Espresso de Peru, [dm](https://www.dm.de/p/d/1646654/dmbio-espresso-de-peru-ganze-bohne) | Name, Marke, 250 g, Peru, „Arabicabohnen“, Siegel, Foto |

Die Codes stammen aus Shopdaten oder Suchtreffern der Händlerseiten, sie sind nicht an der Packung geprüft.

**Barcodes, die schon aus der OFF-Suche stammten (zeigen nur die Datenqualität)**

| Barcode | Antwort von OFF |
|---|---|
| [4008167152729](https://world.openfoodfacts.org/api/v3/product/4008167152729) | Dallmayr „Kaffee Bohnen d'Oro“, 1 kg, Zutat „Kaffeebohnen.“, Foto, Herkunft leer |
| [4260275180036](https://world.openfoodfacts.org/api/v3/product/4260275180036) | Coffee Circle „Filterkaffee Limu“, 1 kg, Äthiopien, Foto |
| [4260212540367](https://world.openfoodfacts.org/api/v3/product/4260212540367) | Merchant & Friends „Wild & Fair“, 250 g, Äthiopien, Bio und Naturland, Foto |
| [4029605002901](https://world.openfoodfacts.org/api/v3/product/4029605002901) | Solino, 1000 g, Äthiopien, „Arabicakaffee“, Foto |

Die ungekürzte Antwort zu Dallmayr hat 249 Felder. Keines davon heißt nach Röstgrad, Geschmack, Mahlgrad oder Preis.

**Preis:** Das Schwesterprojekt Open Prices nennt für den Dallmayr-Kaffee [zwei Preise](https://prices.openfoodfacts.org/api/v1/prices?product_code=4008167152729): 12,99 € (Edeka, Mai 2025) und 23,99 € (Rewe, August 2025). Als Vorausfüllung taugt das kaum.

**Barcodes sind bei kleinen Röstereien unsicher.** In den Shopdaten von sechs Röstereien, je zwei Kaffees und bis zu drei Varianten, hatten nur 19grams durchgehend und The Barn bei einer 1-kg-Packung einen Code. Bei Elbgold, Bonanza, Five Elephant und Hoppenworth & Ploch war das Feld leer. Ob auf der Tüte trotzdem einer steht, zeigen die Daten nicht.

### Lizenzpflichten

| Teil | Lizenz | Was sie verlangt |
|---|---|---|
| Datenbank | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Hinweis auf Quelle und Lizenz, Weitergabe unter gleichen Bedingungen bei öffentlicher Nutzung |
| Einzelne Einträge | [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/) | freie Nutzung, die ODbL ist einzuhalten |
| Fotos | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.en) | Namensnennung, bearbeitete Fassungen nur unter gleicher Lizenz verbreiten |

Die Zuordnung steht in den [Nutzungsbedingungen](https://world.openfoodfacts.org/terms-of-use). Im Einzelnen:

- **Quellenangabe:** Wer Daten oder Fotos wiederverwendet, nennt die Lizenz und Open Food Facts mit Link. Bei einem einzelnen Produkt darf der Link auf die Produktseite zeigen ([Nutzungsbedingungen](https://world.openfoodfacts.org/terms-of-use)).
- **Mustertext der ODbL (4.3):** „Contains information from DATABASE NAME, which is made available here under the Open Database License (ODbL)“, beides verlinkt ([ODbL](https://opendatacommons.org/licenses/odbl/1-0/)).
- **Weitergabepflicht:** Sie gilt für abgeleitete Datenbanken, die man „publicly“ nutzt. „Publicly“ heißt: gegenüber anderen Personen als einem selbst oder denen unter eigener Kontrolle. Interne Nutzung in einer Organisation ist ausgenommen (4.4, 4.5 c).
- **Kleine Mengen:** Rechte an unwesentlichen Teilen berührt die ODbL nicht. Wiederholtes, systematisches Entnehmen kann aber als wesentlicher Teil zählen (6.2).
- **Fotos:** Die CC-Lizenz deckt nur das Recht des Fotografen. Gestaltung der Packung und Marken können anderen gehören, die Prüfung liegt beim Nutzer ([Nutzungsbedingungen](https://world.openfoodfacts.org/terms-of-use)).
- **Freigestellte Fotos:** CC BY-SA 3.0 verlangt die gleiche Lizenz, wenn man eine Bearbeitung verbreitet oder öffentlich zeigt ([Lizenztext 4 b](https://creativecommons.org/licenses/by-sa/3.0/legalcode.en)).

**Vermutung für unseren Fall:** Einzelne Bohnen im privaten Katalog sind eine unwesentliche Menge, und die Weitergabepflicht greift nicht. Ob mitlesende Freunde schon „publicly“ sind, klärt der Text nicht eindeutig. Ein Vermerk „Quelle: Open Food Facts“ mit Link und Lizenz an der Bohne erfüllt die Hinweispflicht. Dafür muss die App je Bohne wissen, welche Daten und welches Foto von dort kommen. Eigene Packungsfotos vermeiden die CC-Pflichten.

## Loffee Labs API

Quelle ist, wo nicht anders genannt, die [API-Dokumentation](https://www.loffeelabs.com/developers/documentation).

- **Umfang:** Bohnen mit Rösterei, Name, Link, Bild, Typ, Röstgrad, Herkunft, Region, Produzent, Höhe, Varietät, Aufbereitung, Geschmack, Ernte und Preis. Suche per Text und Filter, unter anderem nach Land der Rösterei. Einen Barcode gibt es weder als Feld noch als Filter.
- **Herkunft der Daten:** öffentlich verfügbare Angaben, automatisch von Webseiten gesammelt, ohne Gewähr ([Terms](https://loffeelabs.com/terms)).

| Stufe | Bohnen | Grenzen | Kosten |
|---|---|---|---|
| Free | neueste 1.000 | 2.000 Bohnen/Tag, 50 pro Aufruf, 1 Anfrage pro 3 s. Ohne `image`, `tasting-tag`, `general-tag`, `description`, `soldout`, `available` | kein Preis genannt |
| Developer | neueste 25.000, alle aktiven | 50.000 Bohnen/Tag, 1.000 pro Aufruf, alle Felder | Patreon-Stufe „Loffee Developer“, am Testtag 11 € im Monat ([Patreon](https://www.patreon.com/cw/loffee_labs)) |
| Commercial | alle seit 2023 | 250.000 pro Tag | auf Anfrage |

- **Bedingungen:** Free und Developer sind für private, nicht kommerzielle Projekte gedacht. Rohdaten massenhaft abgreifen, spiegeln oder weitergeben ist verboten. Wer abgeleitete Arbeiten veröffentlicht, muss Loffee Labs nennen. Der Zugang ist jederzeit widerrufbar.
- **Speichern einzelner Bohnen** im eigenen Katalog regeln die Bedingungen nicht ausdrücklich. Die Doku beschreibt für Developer selbst einen Abgleich mit einer lokalen Datenbank (`/beans/sync`).
- **Test:** `/roasters` ist laut Doku ohne Schlüssel abrufbar. `api.loffeelabs.com` ließ sich am 22. Dezember 2026 aber nicht auflösen, der DNS-Server 8.8.8.8 meldete NXDOMAIN. Die Website lief. Ob das eine Störung oder ein Dauerzustand ist, ist offen.

**Vermutung:** Bei nur 1.000 neuesten Bohnen weltweit ist die Trefferchance der freien Stufe für eine bestimmte deutsche Tüte klein.

## Weitere Quellen

| Quelle | Inhalt | Lizenz | Für uns |
|---|---|---|---|
| [Project Coffee Bean](https://github.com/Modularity-22/project-coffee-bean) | 225 Bohnen von 52 Röstereien, 41 davon aus Indien. Mit [The Barn](https://github.com/Modularity-22/project-coffee-bean/blob/HEAD/data/companies/the-barn.yaml) aus Berlin | Daten [ODbL 1.0](https://github.com/Modularity-22/project-coffee-bean/blob/HEAD/DATA_LICENSE), Code MIT | zu klein |
| [coffee-data-tracker](https://github.com/jtouley/coffee-data-tracker) | wöchentlicher Katalog, nur US-Röstereien | Daten [CDLA-Permissive-2.0](https://github.com/jtouley/coffee-data-tracker/blob/HEAD/docs/ATTRIBUTION.md), Code MIT | falsches Land |
| [Kissaten](https://github.com/dldx/kissaten) | rund 400 Röstereien mit Röstgrad, Herkunft, Geschmack. 12 Scraper erwähnen Deutschland, darunter 19grams, Bonanza, The Barn, Five Elephant | **keine Lizenz im Repo** | inhaltlich am nächsten, ohne Erlaubnis nicht nutzbar |
| Shopseite der Rösterei | aktuellste Angaben. Manche Shops liefern sie als JSON ([Beispiel](https://thebarn.de/products/la-colina.js)) | keine offene Lizenz gefunden | als Link für Claude denkbar |

Ohne Lizenz gilt das normale Urheberrecht, niemand darf dann vervielfältigen oder abwandeln ([GitHub-Doku](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)).

## Offen

- Wie viele deutsche Röstereien Loffee Labs führt und ob die API wieder erreichbar ist. Beides braucht einen laufenden Host, Bohnenabfragen zusätzlich einen Schlüssel.
- Ob Kissaten auf Anfrage eine Nutzung erlaubt.
- Ob Giangs übliche Bohnen in OFF stehen. Das zeigt erst ein Test mit den Barcodes seiner Packungen.
- Die Wiki-Seiten von OFF mit Hinweisen zur ODbL waren durch einen Bot-Schutz gesperrt und sind nicht ausgewertet.

## Umfang des Tests

19 Anfragen an Seiten und APIs von Open Food Facts, nacheinander, mit dem User-Agent `bean-lookup-test/0.1`. Kein Konto, kein Schlüssel, keine Kontaktdaten.
