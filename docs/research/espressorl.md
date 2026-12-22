# EspressoRL als Vorbild fürs Duell

Recherche zu [Ticket #4](https://github.com/giangnguyen1992/coffee-suite/issues/4), Stand 22.12.2026. Gelesen wurde der Quellcode von [David-Huynh/espressorl](https://github.com/David-Huynh/espressorl/tree/6e6f162a978a015b5efd4b55b354f16939e1a331) am Commit `6e6f162` (19.12.2026). Nichts davon wurde ausgeführt.

## Antwort

- **Vergleich:** Der neue Shot tritt standardmäßig gegen den bisher besten an. Wahlweise geht es gegen den letzten. Antworten: neu besser, Referenz besser, kein merklicher Unterschied. Dazu kommt „kann nicht vergleichen“, das nicht als Duell zählt.
- **Ablösung:** Ein einziger Sieg macht den neuen Shot zum besten. Gleichstand und Niederlage ändern nichts am besten Shot.
- **Nächster Vorschlag:** Ein statistisches Modell schlägt Mahlgrad und Dosis zusammen vor, der Ertrag bleibt fest. Das passt nicht zu unserer Regel „eine Änderung pro Shot“.
- **Anzahl Shots:** Eine Zusage gibt es nicht. Mit Standardwerten endet die Suche frühestens nach 9 gültigen Shots. Die zugrunde liegende Studie arbeitete mit 30 Durchgängen.
- **Missglückte Shots** bleiben gespeichert, zählen aber nie als Duell. Eine neue Bohne startet neu mit einem Ausgangs-Shot.
- **Lizenz:** AGPL-3.0 oder später.
- **Für zwei Personen und wenige Shots am Tag** taugen die Regeln rund um das Duell. Das Rechenverfahren taugt kaum: Es braucht mehr Shots, als eine Packung hergibt, stützt sich auf gemessenen Druck und ändert zwei Werte auf einmal.

## 1. Womit wird verglichen, und welche Antworten gibt es?

**Belegt**

- Es gibt zwei Arten: `best_incumbent` (gegen den besten) und `global_previous` (gegen den letzten) ([cpbo.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/cpbo.py#L42-L44)). Voreingestellt ist der beste ([cpbo_config.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/optimizers/cpbo_config.py#L134)).
- Gespeichert werden genau drei Antworten: `new_better`, `anchor_better`, `tie` ([cpbo.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/cpbo.py#L34-L39)). Punkte oder Sterne gibt es bewusst nicht ([README](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/README.md#L9-L17)).
- „Can't compare / don't remember“ ist eine Enthaltung. Sie erzeugt kein Duell und lässt den besten Shot unverändert. Der Shot selbst bleibt gespeichert ([preference_optimization.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/preference_optimization.py#L311-L342)).
- Die Frage lautet „Which is closer to your goal?“. Darunter stehen Datum, Mahlgrad, Dosis, Ziel und echte Menge des Vergleichs-Shots ([Oberfläche im Firmware-Fork](https://github.com/David-Huynh/gaggiuino-gaggimate/blob/daf678131336222bb29fcd4b2ede7bdbc4be5469/web/src/components/AutoTuningPromptOverlay.jsx#L572-L641)).
- Verglichen wird nur innerhalb eines „Runs“. Er hängt an Maschine, Bohne, Mühle, Maschinenprofil und Geschmacksziel ([cpbo_runtime.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/cpbo_runtime.py#L648-L666)). Ein Feld für die Person ist vorgesehen, hat aber den Standardwert leer ([models.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/models.py#L502)), und im Laufzeitcode war keine Stelle zu finden, die es füllt. Personen werden also praktisch nicht getrennt.
- Bei einem Sieg gegen den besten Shot rückt der neue sofort nach ([preference_optimization.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/preference_optimization.py#L403-L404)). Ein Bestätigungs-Duell gibt es nicht.
- Solange ein Duell offen ist, nimmt der Run keinen weiteren Shot auf ([cpbo_runtime.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/cpbo_runtime.py#L223-L229)).

**Letzter oder bester: was die Fachartikel sagen**

- Das Verfahren stammt aus [Consecutive Preferential Bayesian Optimization](https://arxiv.org/abs/2511.05163v2) (CPBO). Dort geht es immer gegen den **letzten** Kandidaten, weil ältere abkühlen oder verderben und nur der letzte verlässlich vergleichbar ist (Abschnitte 1 und 4.4).
- Der Vergleich gegen den **besten** mit kleiner werdendem Suchbereich kommt aus [Local Preferential Bayesian Optimization](https://arxiv.org/abs/2606.02351v2) (Anhang C.5). Getestet wurde dort in Simulationen, nicht mit Menschen, die schmecken.
- EspressoRL verbindet beides ([cpbo.md](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/docs/cpbo.md#L15-L19)). Der Preis: Der beste Shot kann Tage her sein. Die Enthaltung und die Karte mit den Daten des Vergleichs-Shots fangen das teilweise auf.
- Im Modus „letzter“ geht der beste Shot leicht verloren: Ein Sieg gegen einen schwachen letzten Shot sagt nichts über den besten. Der Code aktualisiert den besten Shot auch nur, wenn gegen ihn verglichen wurde (Zeile 403, siehe oben).

## 2. Wie entsteht der nächste Vorschlag?

**Belegt**

1. Aus Druck- und Durchflusskurve wird berechnet, wie durchlässig der Kaffeepuck war ([puck_hydraulics_kalman.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/puck_hydraulics_kalman.py#L54-L117)).
2. Ein Filter schätzt daraus, wie stark ein Mahlgradschritt und ein Gramm Dosis wirken. Er rechnet auch ein, dass sich Bohnen mit den Tagen ändern ([puck_hydraulics_kalman.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/puck_hydraulics_kalman.py#L267-L277)).
3. Ein vorab trainiertes Modell liefert eine Grundannahme, welche Rezepte gut sind. Die eigenen Duelle verschieben diese Annahme ([stackelberg_outer_core.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/stackelberg_outer_core.py#L1-L15)).
4. Aus einem Raster rund um den Vergleichs-Shot gewinnt der Punkt mit dem besten Verhältnis aus erwartetem Geschmack und Neugier ([stackelberg_outer_core.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/stackelberg_outer_core.py#L345-L423)).

Dabei gilt:

- **Zwei Werte auf einmal.** Mahlgrad und Dosis werden gemeinsam gesucht, der Ertrag bleibt auf dem Wert des Vergleichs-Shots ([stackelberg_outer_optimizer.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/optimizers/stackelberg_outer_optimizer.py#L268-L289)). Temperatur und Druck sind keine Suchwerte.
- **Kleine Schritte am Anfang.** Mit Standardwerten sind es höchstens ±1 Mahlgradschritt und ±1,2 g Dosis. Das ist aus [Startbreite 0,1](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/optimizers/cpbo_config.py#L180-L183), [Wertebereich](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/cpbo.py#L90-L94) und [Formel](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/optimizers/cpbo_trust_region.py#L143-L146) gerechnet.
- **Der Suchbereich atmet.** Drei Siege in Folge verdoppeln ihn. Zwei Duelle ohne Sieg in Folge halbieren ihn, auch ein Gleichstand zählt als „kein Sieg“ ([cpbo_trust_region.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/optimizers/cpbo_trust_region.py#L32-L59)).
- **Ende der Suche.** Ist der Bereich am kleinsten Wert, gibt es keine Vorschläge mehr, bis jemand ausdrücklich weitersucht ([preference_optimization.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/preference_optimization.py#L191-L197)).
- **Jederzeit aufhören.** „Stopp und bestes Rezept zurückholen“ ist ein eigener Befehl. Er beendet die Suche, ohne ein Duell zu erfinden ([preference_optimization.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/preference_optimization.py#L425-L449)).

**Vorsicht beim Lesen der Doku:** `docs/cpbo.md` beschreibt im Hauptteil ein älteres Verfahren mit drei Suchwerten samt Ertrag. Erst [weiter unten](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/docs/cpbo.md#L348-L354) steht, dass Teile davon entfernt sind. Es gilt der Code: Die Suche hat [zwei Werte](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/optimizers/stackelberg_outer_optimizer.py#L1-L10).

## 3. Wie viele Shots braucht das Verfahren?

| Quelle | Zahl | Bedeutung |
| --- | --- | --- |
| Code, Standardwerte | mindestens 9 gültige Shots | 1 Ausgangs-Shot plus 8 Duelle ohne Sieg: 0,1 → 0,05 → 0,025 → 0,0125 → Minimum 0,0078, je zwei Duelle pro Schritt ([Werte](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/optimizers/cpbo_config.py#L80-L84), eigene Rechnung). Jeder Sieg verlängert die Suche. |
| Eingebauter Vergleichstest | 8 Shots pro Packung | nur [simulierte Packungen](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/optimizers/stackelberg_outer_benchmark.py#L1865-L1921). Ergebnisse liegen nicht im Repo. |
| [CPBO-Studie](https://arxiv.org/abs/2511.05163v2), Abschnitt 4.4 | 30 Durchgänge | drei Einstellwerte, drei Personen an einer Lebensmittelmaschine. Die ersten 15 folgten einem festen Plan. Alle drei waren zufrieden, einen kontrollierten Vergleich gab es nicht. |

Einen Beleg mit echten Espresso-Trinkern gibt es im Repo nicht. Die 9 heißen auch nur „Suche beendet“, nicht „bestes Rezept gefunden“.

**Wie viel sagt ein einzelner Sieg?** Setzt man zwei gleich gute Shots in die [Formel des Modells](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/docs/cpbo.md#L127-L141) mit den [Werten aus dem Code](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/optimizers/stackelberg_outer_optimizer.py#L334-L335) ein, lautet die Antwort zu etwa 40 % „neu besser“, zu 20 % „gleich“ und zu 40 % „alt besser“. Zwei Siege in Folge kämen dann noch auf etwa 16 %. Das ist eine eigene Rechnung mit Modellannahmen, keine Messung an Menschen.

## 4. Missglückte Shots

**Belegt**

- Nur Shots mit dem Ende `finished` oder `manual_finished` zählen. Fehler, Abbruch und Unbekanntes sind nie ein Geschmacksurteil ([cpbo_runtime.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/cpbo_runtime.py#L719-L726)).
- Ein ungültiger Shot wird gespeichert, der offene Vorschlag verworfen und sofort neu gerechnet ([preference_optimization.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/preference_optimization.py#L297-L308), [cpbo_runtime.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/cpbo_runtime.py#L261-L270)). Da der ungültige Shot nicht in die Rechnung eingeht, kommt vermutlich fast derselbe Vorschlag heraus.
- Von Hand geht es auch nachträglich: Die Markierung `bad_puck_prep` nimmt den Shot aus der Suche ([services.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/services.py#L251-L253)). Seine Duelle fallen weg, und der beste Shot wird aus dem Verlauf neu bestimmt ([preference_optimization.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/preference_optimization.py#L599-L634)).
- War der ausgeschlossene Shot der beste, fallen auch spätere Duelle gegen ihn weg ([preference_optimization.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/preference_optimization.py#L1112-L1141)).
- Automatisch wird nur **abgewertet**, nicht ausgeschlossen: Weicht ein Shot stark von der Vorhersage ab, zählt sein Duell höchstens zu einem Viertel ([stackelberg_outer_core.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/stackelberg_outer_core.py#L320-L332)). Weicht auch der nächste in dieselbe Richtung ab, gilt das als echte Veränderung, etwa neue Bohne oder verstellte Mühle ([puck_hydraulics_kalman.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/puck_hydraulics_kalman.py#L408-L433)).
- Diese Erkennung braucht gemessenen **Druck und Durchfluss**. Die Markierung `channeling_suspected` ist [erlaubt](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/events.py#L38-L46), löst im Code aber nichts aus.

## 5. Neue Bohne und geänderter Mahlgrad

**Belegt**

- **Neue Bohne** heißt neuer Run. Der erste gültige Shot ist der Ausgangs-Shot, ein Duell gibt es erst ab dem zweiten ([preference_optimization.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/preference_optimization.py#L289-L296)). Eine frühere Bohne läuft beim Zurückwechseln dort weiter, wo sie aufgehört hat ([cpbo.md](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/docs/cpbo.md#L370-L374)).
- **Übernommen wird nur Wissen über die Mühle**, also wie stark ein Schritt wirkt, nicht der Geschmack ([grinder_warm_start.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/grinder_warm_start.py#L131-L195)). Ein Startrezept für neue Packungen ist als [`prepare_new_bag`](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/grinder_warm_start.py#L197-L218) vorhanden, wird aber nur in Tests aufgerufen.
- **Der wirkliche Mahlgrad zählt.** Nach dem Shot fragt die Oberfläche, ob Mahlgrad und Dosis wie vorgeschlagen waren: „Yes“, „Change values“ oder „Not sure“ ([operations.md](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/docs/operations.md#L62-L76)). Abweichungen werden mit den bestätigten Werten gewertet ([cpbo_runtime.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/cpbo_runtime.py#L230-L248)). Bei „Not sure“ bleibt der Shot gespeichert, zählt aber nicht ([cpbo_runtime.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/cpbo_runtime.py#L699-L707)).
- **Der wirkliche Ertrag zählt dagegen nicht.** In die Suche geht der Zielertrag ein, die gewogene Menge wird nur gespeichert ([models.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/domain/models.py#L639-L654)). Für uns ist das wichtig, weil der Handoff berichtet, dass die Fellow die Zielmenge verfehlen kann.
- **Nachträgliche Korrektur** ist erlaubt. Danach wird der Stand aus dem Verlauf neu berechnet ([preference_optimization.py](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/application/preference_optimization.py#L531-L597)).
- **Ein gemeinsamer Mahlgrad pro Bohne** kommt nicht vor. Jeder Run sucht seinen eigenen.
- Die **DF64V** steht im Mühlenkatalog ([grinder_catalog.json](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/src/espresso_rl/models/grinder_catalog.json#L722-L737)): stufenlos, höhere Zahl ist gröber. Die gemessene Wirkung pro Schritt streut dort stark, die Spanne reicht sogar unter null.

## 6. Lizenz

- EspressoRL: AGPL-3.0 oder später ([README](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/README.md#L145-L148), [LICENSE](https://github.com/David-Huynh/espressorl/blob/6e6f162a978a015b5efd4b55b354f16939e1a331/LICENSE)). Wie bei Mousetail bedeutet das: nachlesen ja, Code übernehmen nein.
- Die Oberfläche mit der Duell-Frage liegt in einem anderen Repo und steht laut [README](https://github.com/David-Huynh/gaggiuino-gaggimate/blob/daf678131336222bb29fcd4b2ede7bdbc4be5469/README.md#L49-L51) unter CC BY-NC-SA 4.0. Auch dort nichts kopieren.
- Der [Code zum CPBO-Artikel](https://github.com/aerarslan/CPBO) hat keine Lizenzangabe.
- Einordnung ohne Rechtsberatung: Regeln wie „ein Sieg löst ab“ oder „Gleichstand behält“ selbst zu programmieren ist etwas anderes, als Code zu übernehmen.

## 7. Was das für diesen Haushalt bedeutet

Eine Beispielrechnung: 250 g Bohnen ergeben bei 18 g Dosis knapp 14 Shots. Teilen sich zwei Personen die Packung, bleiben etwa 7 pro Person, bei zwei Getränken noch weniger pro Rezept. Das liegt unter den 9 Shots, nach denen EspressoRL frühestens fertig ist.

**Übertragbar (Einschätzung)**

| Regel | Warum sie passt |
| --- | --- |
| Drei Antworten, „gleich“ behält das bisherige Rezept | einfach, und bei Gleichstand wandert nichts ziellos |
| Vierte Möglichkeit „kann ich nicht vergleichen“ | bei ein bis zwei Shots am Tag liegt der Vergleichs-Shot oft einen Tag zurück |
| Daten des Vergleichs-Shots neben der Frage | hilft dem Gedächtnis |
| Missglückt heißt: gespeichert, kein Duell, auch nachträglich setzbar | deckt sich mit „Rezept oder ich?“ |
| Der bestätigte Mahlgrad und die bestätigte Dosis zählen, nicht der Vorschlag | wichtig bei Mahlgrad von Hand. Die gewogene Menge sollte bei uns anders als dort dazugehören |
| Bestes Rezept jederzeit zurückholen, Suche darf enden | niemand muss morgens experimentieren |
| Mehrere Duelle ohne Sieg heißen: kleinere Schritte oder aufhören | als einfache Regel ohne Statistik machbar |

**Nicht übertragbar**

- **Das Rechenverfahren.** Es ändert Mahlgrad und Dosis gemeinsam, wir wollen genau eine Änderung.
- **Die Suchwerte.** EspressoRL sucht Mahlgrad und Dosis. Bei uns ist der Mahlgrad pro Bohne geteilt, und Personen unterscheiden sich über Menge, Temperatur und Druck. Das sucht EspressoRL gerade nicht.
- **Die automatische Erkennung.** Die Fellow liefert laut Handoff keinen gemessenen Druck. Aus der Gewichtskurve allein lässt sich dieses Verfahren nicht nachbauen.

## 8. Offen geblieben

- **Letzter oder bester Shot?** EspressoRL nimmt den besten, die Studie dahinter den letzten. Keine Quelle prüft das für Espresso mit einem Tag Abstand oder für Milchgetränke.
- **Ein Sieg oder zwei?** EspressoRL nimmt einen. Die Rechnung in Abschnitt 3 spricht für Vorsicht, zwei Siege kosten aber mindestens einen weiteren Shot.
- **Wie gut ist EspressoRL in der Praxis?** Dazu fand sich im Repo nichts.
- **Channeling allein aus der Gewichtskurve** erkennen: Dafür ist EspressoRL kein Vorbild.
