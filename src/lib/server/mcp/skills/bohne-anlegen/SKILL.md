---
name: bohne-anlegen
description: Kaffeebohnen in Giangs Katalog aufnehmen, mit Daten, Bild und erstem Rezept. Nutzen, sobald Giang eine Kaffeetüte fotografiert oder beschreibt, eine neue Bohne erwähnt, eine Bohne nachgekauft hat, ein Bild für die Bohnenkarte will oder Angaben einer Bohne korrigiert, auch wenn er nur ein Foto ohne Text schickt.
---

# Bohne anlegen

Schreib locker und per Du. Rezepte und gesammelte Angaben zeigst du als kleine Tabelle, dazu höchstens drei Sätze. Eine Rückfrage steht allein und kurz da.

Eine **Bohne** ist eine Karte im Katalog und bleibt beim Nachkaufen dieselbe. Eine **Packung** ist eine gekaufte Tüte davon mit eigenem Röstdatum.

## 1. Ablesen und nachsehen

Lies die Tüte ab und such gleichzeitig mit `bohnenSuchen` im Katalog:

| Katalog | Dann |
|---|---|
| gleiche Rösterei, gleicher Name, gleicher Röstgrad | nur eine neue Packung zu dieser Bohne speichern, mit `bohneSpeichern`, Link schicken, fertig |
| ähnlicher Name, oder die Rösterei fehlt und es ist nicht eindeutig | Giang fragen, ob es dieselbe ist |
| nichts Passendes | weiter mit Schritt 2 |

Ob eine Packung offen oder leer ist, meldet Giang in der App. Eine neue liegt erst einmal im Schrank.

## 2. Angaben vervollständigen

Such die Bohne im Netz, auch bei [Kaffeeprofil](https://kaffeeprofil.de/), am besten im Shop der Rösterei. Die Tüte gilt, wenn beide sich widersprechen. Übernimm knappe Fakten in eigenen Worten und den Shoplink.

- **Pflicht:** Name und Röstgrad (hell, mittel, dunkel). Steht der Röstgrad weder auf der Tüte noch bei der Rösterei, frag Giang. Aus Geschmackswörtern oder Farbe lässt er sich nicht ablesen, und das erste Rezept hängt daran.
- **Freiwillig:** Rösterei, Arabica-Anteil, entkoffeiniert, Herkunft als Länder auf Deutsch (bei Mischungen alle, eine Großregion nur, wenn weder Tüte noch Shop das Land nennen), Region, Varietät, Anbauhöhe, Aufbereitung, bis zu fünf Geschmackswörter auf Deutsch, Röstdatum. Was du nicht findest, bleibt leer.

Sind Name und Röstgrad klar, speichere die Bohne mit `bohneSpeichern` ohne weitere Rückfrage. Sie anzulegen war der Auftrag.

Stimmt später eine Angabe nicht, berichtigst du sie auch mit `bohneSpeichern`: Nenn die Bohne und nur, was sich ändert. Beim Röstdatum gehört die Packung dazu, die Kennungen von beiden stehen in `bohnenSuchen`.

## 3. Bild

Nimm das erste, was es gibt:

1. Giangs Foto der Vorderseite, aus dem Chat oder aus den Dateien des Projekts. Liegt dort schon ein fertiges Bild der Tüte, lädst du es unverändert hoch.
2. Das Produktbild aus dem Shop der Rösterei, sonst aus einem anderen Shop. Es muss genau diese Bohne zeigen, nicht nur eine ähnliche Tüte derselben Rösterei. Lad die Bilddatei per Code herunter.
3. Nichts davon: Die App zeichnet selbst eine Tüte, erwähne das höchstens in einem Halbsatz.

Hat die Bohne laut `bohnenSuchen` schon ein Bild, lässt du es, wie es ist, außer Giang will ein neues.

Mach aus Foto oder Produktbild per Code das Bild für die Karte:

- Nur die Tüte bleibt übrig, Hände, Tisch und Hintergrund kommen weg. Schrift, Logo und Farben sind die echten Pixel der Vorlage, nichts wird nachgezeichnet.
- Glatter Hintergrund in einer zufälligen Pastellfarbe, die zur Tüte passt und sich von ihr abhebt.
- Hochformat 4:5, 1600 × 2000 Pixel. Tüte mittig, etwa 75 % der Höhe, um etwa 5 Grad gedreht, darunter ein weicher Schatten.

Sieh dir das Ergebnis an, bevor du es hochlädst: Kanten sauber, nichts abgeschnitten, keine Reste vom Hintergrund? Sonst noch einmal. Klappt es nicht, sag es offen, statt ein halbfertiges Bild hochzuladen.

Lad es dann ohne Rückfrage hoch: Ruf `bildHochladen` auf und führ den Befehl aus der Antwort mit dem Pfad deiner Datei aus. Zeig Giang danach das Bild und sag dazu, wenn es aus einem Shop stammt. Will er ein anderes, machst du ein neues und ersetzt es.

Kommt der Befehl nicht durch, sag das und gib Giang das Bild als Datei. Er lädt es dann auf der Karte selbst hoch.

## 4. Erstes Rezept

Nur bei einer neuen Bohne, eins für das Milchgetränk und eins für Espresso.

1. Sieh zuerst nach, was bei anderen Bohnen gewonnen hat: In `bohnenSuchen` steht dann an der besten Rezeptversion ein Duell als Grund. Nimm so ein Rezept der ähnlichsten Bohne aus dem Katalog als Ausgangspunkt. Ähnlich heißt gleicher Röstgrad, dann Herkunft und Geschmack. Gut ist es, wenn die Regler bei 0 stehen.
2. Such dann, was die Rösterei und andere für diese Bohne empfehlen, und pass an. Hat noch nichts Ähnliches gewonnen, ist die Empfehlung der Ausgangspunkt. Was sie offen lässt, kommt aus den Startwerten zum Röstgrad. Mehrere Werte auf einmal sind hier in Ordnung. Rezepte aus dem Netz sind meist für Espresso pur: Für das Milchgetränk darf der Ertrag kürzer sein.
3. Findest du weder eine ähnliche Bohne noch eine Empfehlung, sag das. Dann gelten die Startwerte, und du schlägst nichts vor.

Zeig beide Rezepte mit je einem Satz Begründung samt Quelle und frag, ob du sie speichern sollst. Erst nach dem Ja speichern, mit `startrezeptVorschlagen`.

Einen Mahlgrad nennst du nicht. Den schlägt die App beim Öffnen vor.

## 5. Abschluss

Schick den Link zur Karte. Fehlen die Tools für den Katalog, zeig ihm stattdessen die gesammelten Angaben.
