# Fakten für den Barista-Skill

Recherche für [#1](https://github.com/giangnguyen1992/coffee-suite/issues/1), Stand 23.12.2026. Nur gelesen, nichts an Maschine oder Mühle ausprobiert. Grenzen und Werksprofile stehen in [machine-limits.md][limits] und werden hier nicht wiederholt.

## Antwort

- **Verhältnis schlägt Temperatur.** Im besten Versuchsplan zu Espresso ist der Ertrag der stärkste Hebel. Temperatur zwischen 80 und 98 °C änderte die gelöste Menge kaum.
- **In Milch zählt etwas anderes als pur.** Ein kürzerer Shot macht den Flat White rechnerisch nicht kräftiger. Stärker wird er durch weniger Milch oder mehr Dosis. Das Verhältnis ändert dort eher den Geschmack als die Stärke.
- **„Bitter = überextrahiert“ ist schlecht belegt.** Bitterkeit hing in der Messung an der Stärke, nicht an der Ausbeute. „Sauer = unterextrahiert“ passt besser, gilt aber auch nur zusammen mit hoher Stärke. Beides ist an Filterkaffee gemessen.
- **Laufzeit ist Kontrolle, kein Ziel.** „25 bis 30 Sekunden“ zählt ab Knopfdruck und gilt nur für klassische Rezepte. Unsere Laufzeit beginnt beim ersten Tropfen und ist kürzer.
- **Unter rund 3 s Unterschied ist nichts bewiesen.** Selbst mit automatischem Tamper streuten Shots mit bis zu 2,4 s Standardabweichung.
- **Niemand hat gemessen, was am dringendsten fehlt:** Verhältnis in Milchgetränken, Sekunden je Strich bei der DF64V, Streuung des Mengenstopps der Series 1.

## Wie sicher ist was?

**[M]** gemessen und nachlesbar. **[H]** Hersteller. **[F]** Erfahrung eines Fachmanns. **[?]** Forum oder schwache Quelle. **[R]** eigene Rechnung oder eigener Schluss.

## 1. Was die Stellgrößen bewirken

Beste Quelle: TU München 2023, 20 g Dosis, eine Arabica aus Kolumbien, 48 Shots ([Schmieder 2023][tum]). Gemessen wurde Chemie, kein Geschmack. Der Fluss war fest eingestellt. Auf unserer Maschine ist der Druck fest, feineres Mahlen bremst dort zusätzlich den Fluss.

| Änderung | Gelöste Menge bei 20 g Dosis | Beleg |
|---|---|---|
| Verhältnis 1:1 → 1:2 → 1:3 | 2,97 → 3,87 → 4,15 g | [M] [TUM][tum] |
| Temperatur 79 → 88 → 97 °C, 1:2 | 3,96 → 3,88 → 4,01 g. Einzeln kein messbarer Effekt, im Gesamtmodell ein kleiner | [M] [TUM][tum] |
| Fluss 1 → 2,8 ml/s, 1:2 | 4,10 → 3,81 g | [M] [TUM][tum] |
| Mahlgrad fein → mittel → grob, 1:2 | 3,65 → 3,88 → 3,92 g | [M] [TUM][tum] |

- **2 g Ertrag sind viel.** 38 statt 40 g im Becher ändern die Konzentration etwa so stark wie der halbe Fluss. Die Autoren raten: erst den Ertrag genau treffen, dann den Rest optimieren ([M] [TUM][tum]).
- **±0,3 beim Verhältnis gegen ±2 °C.** Bei 18 g ergibt 1:1,7 rund 10,8 % Stärke, 1:2 rund 9,7 % und 1:2,3 rund 8,7 %. Für ±2 °C ist aus denselben Daten kein sicherer Effekt abzulesen ([R] aus [TUM][tum]).
- **Mahlgrad:** Feiner löst nur bis zu einem Punkt mehr. Darunter fließt das Wasser ungleichmäßig, die Ausbeute sinkt und die Streuung steigt ([M] [Cameron 2020][cameron]). Perger rät, etwas gröber zu bleiben als dieser Punkt ([F] [Zeit][bh-time]).
- **Laufzeit und Mahlgrad** hingen bei 6 bar fast genau linear zusammen, R² = 0,995 ([M] [Cameron 2020][cameron]). Zwischen zwei gemessenen Shots darf man also grob interpolieren, nahe am Verstopfen nicht ([R]).
- **Dosis:** Weniger Kaffee bei gleicher Tassenmenge erhöht die Ausbeute ([M] [Cameron 2020][cameron]). Fellow hält ±0,3 g für unkritisch ([H] [Dial-in][f-dial]).
- **Dosis als Feinregler:** Fellow empfiehlt 0,2 g, wenn der nächste Mahlschritt zu groß ist ([H] [Dial-in][f-dial]). Perger verbietet genau das, weil es alle anderen Entscheidungen verschiebt ([F] [Zeit][bh-time]). Die DF64V ist stufenlos, also braucht man den Trick kaum ([R]).
- **Druck:** Der Fluss steigt bis etwa 4,5 bar und bleibt danach fast gleich ([M] [Waszkiewicz 2026](https://arxiv.org/abs/2512.21528), Zahlen bei [Decent](https://decentespresso.com/blog/the_nine_bar_question)). 9 auf 8 bar ist deshalb ein kleiner Schritt ([R]). Weniger Druck erhöhte die Ausbeute ([M] [Cameron 2020][cameron]).
- **Vorbrühen:** Längeres Vorbrühen verlangt feineres Mahlen, sonst läuft der Shot danach zu schnell ([F] [Gagné][gagne-buch], [Decent][dqa]). Gleicher Mahlgrad und längeres Vorbrühen sind also kein sauberer Vergleich ([R]).
- **Fallender Druck** am Ende verringert Härte und Bitterkeit im Nachgeschmack ([F] [Gagné][gagne-buch]). Rao begründet es damit, dass der Fluss dann nicht davonläuft ([F] [Rao][rao-flow]).

### Temperatur: gute Quellen widersprechen sich

- 80 gegen 93 °C: 11 von 24 Testern fanden den abweichenden Espresso, nötig wären 13 gewesen ([M] [Klotz 2020][klotz]). Kleine Studie, dunkle Mischung mit Robusta. Sie zeigt keinen Unterschied, beweist aber auch keine Gleichheit.
- 87 gegen 93 °C: kein Unterschied, wenn Stärke und Ausbeute gleich sind ([M] [Batali 2020][batali], Filterkaffee). Die Autoren warnen selbst, dass Espresso empfindlicher sein könnte.
- 88 bis 98 °C: 92 °C war am besten, entschieden haben Aromen, weniger der Grundgeschmack ([M] [Andueza 2003](https://doi.org/10.1002/jsfa.1304)).
- Kaffeemacher nennt 2 bis 3 °C mehr als letzten Schritt gegen Säure, erst nach Mahlgrad und Puck ([F] [Mahlgrad][km-grind]). Barista Hustle rät: trocken → kühler, sauer → wärmer ([F] [Rezepte](https://www.baristahustle.com/blog/espresso-recipes-putting-it-all-together/)).
- **Schluss [R]:** Temperatur zuletzt ändern und dann um 2 bis 3 °C, nicht um 0,5 °C. Die Laufzeit ändert sie nicht: zwischen 80 und 95 °C blieb sie gleich ([M] [Barista Hustle][bh-temp]).

### Regeln, die schlecht belegt sind

| Regel | Was die Quellen sagen |
|---|---|
| „Bitter = überextrahiert“ | Bitter stieg nur mit der Stärke, nicht nachweisbar mit der Ausbeute ([M] [Batali 2020][batali], Filter). Eine andere Studie über mehrere Röstgrade sieht laut Batali beides. |
| „Sauer = unterextrahiert“ | Sauer stieg mit der Stärke und fiel mit der Ausbeute ([M] [Batali 2020][batali], Filter). Ein kürzerer Shot kann also saurer werden, obwohl er kräftiger ist ([R]). |
| „Sauer, also feiner“ | Zu fein kann zugleich sauer und bitter schmecken, weil ein Teil des Pucks trocken bleibt ([M] und Deutung: [Cameron 2020][cameron]; [F] [Kaffeemacher][km-grind]). Dann hilft gröber oder bessere Vorbereitung. |
| „25 bis 30 Sekunden“ | Cameron vermutet, dass genau diese Vorgabe zu fein mahlen lässt ([Cameron 2020][cameron]). Ein anderes Team fand für seine Bohne trotzdem rund 30 s am besten, mit einem Tester ([M] [Smrke 2024][fines]). Fellow selbst gibt 25 bis 45 s an ([H] [Erster Shot][f-first]). |
| „Gleiche Ausbeute, gleicher Geschmack“ | 22 % erreicht man fein und langsam oder grob und schnell, mit verschiedener Zusammensetzung ([M] [Cameron 2020][cameron]). |
| „Nasser Puck = schlechter Shot“ | Das Aussehen des Pucks sagt laut Fellow nichts über den Shot ([H] [Puck](https://help.fellowproducts.com/hc/en-us/articles/47451172391451)). |

**Trick von Perger:** Einen bitteren Shot mit Wasser verdünnen. Verschwindet die Bitterkeit, war nur die Stärke schuld ([F] [Stärke](https://www.baristahustle.com/blog/espresso-recipes-strength/)).

## 2. Was in Milch anders ist

Zum Verhältnis von Espresso in Milchgetränken fand sich **keine** Messung. Die folgende Tabelle ist unsere Rechnung aus den Münchner Daten: Werte zwischen den gemessenen Verhältnissen geschätzt, umgelegt auf 18 g.

| Verhältnis | Ertrag | Gelöst | Anteil Kaffee mit 120 / 150 / 180 ml Milch |
|---|---|---|---|
| 1:1 | 18 g | 2,6 g | 1,9 / 1,6 / 1,3 % |
| 1:1,5 | 27 g | 3,2 g | 2,2 / 1,8 / 1,5 % |
| 1:2 | 36 g | 3,5 g | 2,2 / 1,9 / 1,6 % |
| 1:2,5 | 45 g | 3,7 g | 2,2 / 1,9 / 1,6 % |
| 1:3 | 54 g | 3,7 g | 2,2 / 1,8 / 1,6 % |

- **Zwischen 1:1,5 und 1:3 bleibt die Stärke im Milchgetränk fast gleich.** 30 ml weniger Milch wirken deutlich stärker, 1 g mehr Kaffee bringt rund 4 bis 5 % ([R]). „Kürzer, damit er durchkommt“ stimmt für die Stärke also nicht. Für den Geschmack kann es trotzdem stimmen.
- **Was kürzer in Milch ändert:** Decent beschreibt kurze Shots als einfacher, mit weniger Säure und Komplexität, und empfiehlt sie deshalb für Milch ([F] [Decent][dqa]). Gagné verbindet kurze Shots dagegen mit mehr Salz und Säure ([F] [Gagné][gagne-buch]). Der Widerspruch bleibt offen, der Röstgrad dürfte mitspielen ([R]).
- **Fachleute gehen mit Milch kürzer:**
  - Fellow: 1:2,5 statt 1:3 bei gleicher Gesamtzeit von 28 bis 32 s ([H] [Stereoscope][r-stereo]). Das geht nur mit feinerem Mahlen ([R]).
  - Fellow: dunkle Röstung 1:1,5 mit Milch, pur bis 1:2 ([H], aus [machine-limits.md][limits]).
  - Weltmeister Jasin 2024: 20 g auf 30 g, Bohne „ziemlich entwickelt“ ([F] [Barista Hustle](https://www.baristahustle.com/coffee-overdose/)).
  - Gegenmeinung im Forum: ein eigenes Rezept für Cappuccino braucht es nicht, 1:2 bis 1:2,5 reicht ([?] [kaffee-netz](https://www.kaffee-netz.de/threads/brewratio-des-espresso-eines-cappucino.136025/)).
- **Was Milch überdeckt:** Bitteres nimmt ab, sonstige Kaffeenoten auch. Bei dunkler Röstung blieb Bitter trotzdem vorn ([M] [Milchstudie 2025](https://doi.org/10.1021/acs.jafc.4c12852), Filterkaffee mit nur 30 % Milch). Unser Flat White hat rund 80 % Milch, dort ist der Effekt vermutlich größer ([R]).
- **Herkunft verschwindet:** Drei Herkünfte unterschieden sich als Espresso, im Cappuccino mit 150 g Milch nicht mehr ([M] [Fitri 2025](https://doi.org/10.48130/bpr-0024-0040)). Feine Fruchtnoten sind in Milch deshalb ein schwaches Ziel ([R]).
- **Fett und Eiweiß:** Fettarme, fein homogenisierte Milch ließ mehr Kaffeearoma durch. Zugesetztes Kasein dämpfte Kaffee und machte es cremiger ([M] [Parat-Wilhelms 2005](https://doi.org/10.1007/s00217-005-1152-1)). Ein Wechsel der Milch ist also selbst eine Änderung am Rezept ([R]).
- **Röstgrad:** Decents Milchprofil zielt auf mittelhell bis mitteldunkel, mehr Körper, weniger Säure, 25 bis 30 s ([F] [Profile][dpg]). Eine Messung, welcher Röstgrad in Milch am besten schmeckt, fand sich nicht.

## 3. Was Fellow zur Series 1 sagt

- **Reihenfolge:** Profil nach Röstgrad wählen, 18 g nach dem Mahlen wiegen, dann nur am Mahlgrad drehen. Schnell → feiner, langsam → gröber, je weniger als eine Zahl an der Mühle ([H] [Erster Shot][f-first], [Dial-in][f-dial]). Temperatur und Verhältnis nennt Fellow nicht als Mittel gegen sauer oder bitter, nur Mahlgrad, Verteilung und Profil ([H] [sauer](https://help.fellowproducts.com/hc/en-us/articles/46906525949211), [bitter](https://help.fellowproducts.com/hc/en-us/articles/46906469222683)).
- **Feedback der Maschine:** „Feiner“ oder „gröber“ richtet sich nach Zeit und Menge im Vergleich zum Profil, nicht nach Geschmack ([H] [Feedback](https://help.fellowproducts.com/hc/en-us/articles/47185116111131)). Wie eng das Zielfenster ist, veröffentlicht Fellow nicht.
- **Mengenstopp:** Die Maschine schätzt aus dem Wasserfluss, sie wiegt nicht. Dazu kommt ein fester Zuschlag für Kopfraum und Leitungen, 48 ml beim ersten und 44 ml bei weiteren Shots ([H] [Nerdy Settings][f-nerdy]).
- **Streuung:** Schwankungen von Shot zu Shot nennt Fellow normal, ohne Zahl. Erst wenn der Ertrag dauerhaft um rund 5 g abweicht, soll man kalibrieren ([H] [Mengenstopp][f-vol]).
  - Ein Test traf 36 g meist genau, ein- oder zweimal 35 g ([F] [Tom's Guide](https://www.tomsguide.com/home/coffee-makers/fellow-espresso-series-1-review)). Ein anderer fand sie vor dem Kalibrieren „wildly inconsistent“ ([F] [Coffeeness][cness]).
  - Bohne, Mahlgrad und Profil verschieben den Ertrag, schreibt Fellow selbst im Forum ([H] [Home-Barista](https://www.home-barista.com/marketplace/fellow-espresso-series-1-t99147-410.html)).
  - **Folge [R]:** Nach jeder Änderung den Ertrag auf der Waage prüfen. Das Verhältnis im Profil ist nur das Ziel.
- **Aufwärmen:** Fellow sagt 2 Minuten und gleicht die ersten drei Shots getrennt aus, weil Leitungen und Siebträger noch kühler sind ([H] [Nerdy Settings][f-nerdy]). Coffeeness fand die Maschine erst nach etwa 10 Minuten stabil ([F] [Coffeeness][cness]). Erster und zweiter Shot des Morgens sind deshalb kein ganz fairer Vergleich ([R]).
- **Stufen zu kurz:** Ein Shot kann seine Zielzeit nicht erreichen, wenn die Druckstufen vorher enden ([H] [Opus 2](https://help.fellowproducts.com/hc/en-us/articles/56361337841691)). Umgekehrt läuft der Druckabfall nie, wenn die Menge vorher erreicht ist ([R]).
- **Alter der Bohne:** Fellow nennt „1 bis 2 Wochen“, „unter 2 bis 3 Wochen“ und „bis 3 bis 4 Wochen“, je nach Seite ([Dial-in][f-dial], [Erster Shot][f-first], [Crema][f-crema]).

## 4. DF64V

- **Skala:** Der Hersteller nennt nur „stufenlos“, keine µm ([H] [DF][dfg]). Ein Nutzer hat 8,3 µm je Strich an der DF64V gemessen und 10,4 µm an der alten DF64 ([?] [Home-Barista](https://www.home-barista.com/grinders/user-experience-with-timemore-sculptor-grinders-078-078s-t89609-10.html)). Verbreitet sind 12,5 µm, das gilt der alten DF64. Alles meint den Abstand der Scheiben, nicht die Korngröße.
- **Sekunden je Strich: keine verlässliche Zahl.** Eine Sammelseite zur DF64 nennt 1 bis 2 s und an anderer Stelle bis 3,5 s, ohne Methode ([?] [GrindDial][gd]). Ein Nutzer der DF64 Gen 2 mit neuen Scheiben verstopfte bei 15 und hatte bei 17 schon 40 g in 18 s ([?] [Home-Barista](https://www.home-barista.com/grinders/df64-gen2-grinder-adjustment-query-t93068.html)). Die Steigung muss man je Bohne und Profil selbst messen ([R]).
- **Bereich:** Ein Test der Gen 3 mahlte Espresso ebenfalls zwischen 15 und 25 ([F] [Caffeinally][caf]). Zahlen anderer Leute gelten nicht für unsere Mühle, weil der Berührungspunkt der Scheiben je Gerät woanders liegt ([?] [GrindDial][gd]).
- **Retention:** 0,7 g bleiben ohne Blasebalg zurück und kommen beim nächsten Mal mit. Mit Wasserspray und Blasebalg streut die Menge nur um 0,08 g. Weitere 1,6 g sitzen dauerhaft fest ([M] [Kaffeemacher][km-v]).
- **Nach dem Verstellen:** Kaffeemacher rät allgemein, 2 bis 6 g zu verwerfen ([F] [Mahlgrad][km-grind]). Ohne Blasebalg wären bei uns bis zu 0,7 von 18 g alt, rund 4 % ([R]).
- **Spray (RDT) ist selbst eine Stellgröße.** Hendons Gruppe maß bis zu 50 % längere Shots, mit drei Shots je Variante ([M] [SCA](https://sca.coffee/sca-news/25/issue-21/its-electric-understanding-and-reducingstatic-electricity-during-grinding-nf9hj)). Socratic Coffee fand mit zehn Shots nur 1,9 s mehr, keinen Gewinn und eher mehr Streuung ([M] [Socratic][socratic]). Kaffeemacher hält die DF64V ohne Spray für unbrauchbar ([F] [Kaffeemacher][km-v]). Also immer sprühen und immer gleich viel ([R]).
- **Drehzahl:** 600 bis 1800 U/min ([H] [DF][dfg]). Langsamer gab bei der Gen 3 mehr Feinanteil, langsamere Shots und mehr Klumpen ([F] [Caffeinally][caf]). Kaffeemacher fand auf anderen Mühlen hohe Drehzahl für Espresso besser ([F] [Kaffeemacher][km-v]). Über 24 Mühlen sah Gagné keinen klaren Zusammenhang ([M] [Gagné](https://coffeeadastra.com/2023/09/21/what-i-learned-from-analyzing-300-particle-size-distributions-for-24-espresso-grinders/)). Bei 600 blockiert sie gelegentlich, Nutzer raten zu 1000 und mehr ([?] [Home-Barista](https://www.home-barista.com/grinders/turin-df64v-grinder-t86107-50.html)).
  **Folge [R]:** Drehzahl festlegen, um 1200 bis 1400, und nie als Tipp ändern. Sonst passt kein alter Mahlgrad mehr.
- **Neue Scheiben:** Beim Einmahlen wird das Mahlgut bei gleicher Einstellung gröber, gemessen an einer EG-1 über rund 10 kg ([M] [Gagné](https://coffeeadastra.com/2019/05/27/seasoning-grinder-burrs-and-grind-quality-2/)). Man stellt also mit der Zeit feiner. Für die DF64V gibt es nur Forenwerte von 1 bis 3 kg ([?] [CoffeeSnobs](https://coffeesnobs.com.au/forum/equipment/grinders/945146-df64v/page9)).

## 5. Gewichtskurven lesen

Für die Waage allein gibt es keine geprüfte Methode, um Channeling zu erkennen. Die Fachleute lesen Druck **und** Fluss. Eine Druckkurve haben wir nicht.

| Bild in der Kurve | Wahrscheinlich | Beleg |
|---|---|---|
| Fluss steigt zum Ende sanft an | Normal bei festem Druck, weil der Puck sich auflöst | [F] [Rao][rao-flow], [Decent][dpf] |
| Von Anfang an schnell und gleichmäßig | Insgesamt zu grob, nicht Channeling | [F] [Decent][dqa] |
| Lange fast nichts, dann langsam | Zu fein oder zu viel Dosis | [F] [Rao](https://www.scottrao.com/blog/2019/4/6/extraction-curve-analysis), dort an Druck und Fluss gelesen |
| Plötzlicher Knick nach oben | Verdacht auf Channeling | [R] aus [Rao][rao-flow]: ein Kanal senkt den Widerstand schlagartig |
| Viel langsamer als sonst, gleiche Einstellung | Oft ein Ausreißer, 15 bis 25 % der tief gerührten Shots bei Gagné (24 Shots insgesamt), und zwar verstopfte, keine zu schnellen | [M] [Gagné][gagne-puck] |

- **Fluss je Stil:** klassisch 0,5 bis 1,5 ml/s, Turbo 2 bis 5, Allongé um 4 ([F] [Gagné][gagne-buch]).
- **Leicht steigender Fluss, etwa 1 auf 2 ml/s, schmeckt laut Decent am besten.** Zum Ende fallender Fluss schmeckt flach ([F] [Decent][dpf]). Rao bevorzugt gleichmäßigen Fluss ([F] [Rao][rao-flow]).
- **Vor allem der Anfang streut.** Bei Barista Hustle kam ein großer Teil der Zeitschwankung aus dem ersten Teil des Shots ([M] [Temperatur][bh-temp]). Bei Gagné schwankte der Spitzenwiderstand um 40 %, wenn er nur oben rührte, der am Ende nur um 5 % ([M] [Gagné][gagne-puck]). Der Fluss im letzten Drittel ist deshalb der ruhigere Vergleichswert für den Mahlgrad ([R]).
- **Nicht sicher aus der Kurve:** Ausbeute, Geschmack, Channeling, und ob Mahlgrad, Dosis, Spray oder Puck schuld ist. Eine glatte Kurve beweist keinen gleichmäßigen Puck ([R]). Smrke kennt keine gute Methode, Channeling in einem Shot zu messen ([F] [Barista Hustle][bh-age]).
- **Zeiten nur bei gleichem Gewicht vergleichen.** Weil der Stopp streut, nimmt man die Sekunden bis zu einem festen Gewicht, etwa 36 g ([R]).

## 6. Alter der Bohne

| Quelle | Ruhezeit |
|---|---|
| Kaffeemacher ([F] [Mahlgrad][km-grind]) | rund 2 Wochen für Espresso |
| Rao ([F] [Resting](https://www.scottrao.com/blog/restingbeans)) | dunkel und ölig höchstens 1 Tag, Trommelröster 1 bis 2 Tage, Heißluft 1 bis 4 Wochen, je heller desto länger |
| Fellow ([H] [Crema][f-crema]) | „in den letzten Tagen geröstet“ braucht noch Zeit |

- **Ganz frisch: Widerspruch.** Kaffeemacher und Rao sagen, frische Bohnen bremsen den Shot. Smrke maß das Gegenteil: Ganz frisch musste er feiner mahlen als nach 10 Tagen, danach wieder feiner ([M], berichtet von [Barista Hustle][bh-age]). Am gröbsten steht die Mühle also um Tag 10.
- **Danach** gilt übereinstimmend: Je älter und je länger offen, desto schneller läuft der Shot, desto feiner muss man mahlen ([F] [Kaffeemacher][km-grind], [H] [Dial-in][f-dial]). Wie viele Striche pro Woche, hat niemand veröffentlicht.
- **Wann nachstellen [R]:** Wenn zwei Shots hintereinander in dieselbe Richtung abweichen, nicht nach Kalender. Das Mitrücken stellt nur die Zeit wieder her, verlorenes Aroma kommt nicht zurück.
- **Andere Ursachen:** Schwüle Tage bremsen den Shot ([F] [Kaffeemacher][km-grind]). Dunkle, alte und entkoffeinierte Bohnen laufen schneller ([H] [Erster Shot][f-first]).

## 7. Mehrere Werte zugleich ändern

Sinnvoll ist das nur, wenn eine Änderung sonst ein anderes Rezept zerstört:

- **Kürzer und feiner:** hält die Laufzeit. Fellow macht es bei der Milchvariante so ([Stereoscope][r-stereo]).
- **Länger vorbrühen und feiner:** siehe Abschnitt 1.
- **Weniger Dosis und feiner,** sonst läuft er zu schnell ([R]).
- **Ein anderer Stil als Ganzes** im Entdecker-Modus. Dann nicht gegen die übliche Laufzeit prüfen.

Zeiten unten sind **Gesamtzeiten ab Pumpenstart**, wie in den Quellen. Die Laufzeit ab erstem Tropfen ist kürzer. Bei Gagné kam der erste Tropfen mit Vorbrühen nach 11 bis 12 s ([M] [Gagné][gagne-puck], andere Maschine). Den Abstand für die Series 1 misst man selbst: Sekunden am Display minus Laufzeit ([R]).

| Stil | Rezept | Gesamtzeit | Milch? |
|---|---|---|---|
| Ristretto, dunkel | 90 °C, 1:1,5, 8 bar, kein Vorbrühen ([H] [Werksprofil][limits]) | 25 bis 45 s | ja |
| 80er-Espresso, dunkel | 82 °C fallend, 1:2 oder 1:1, feiner ([F] [Decent][dpg]) | über 40 s, 1:1 bis 60 s | ja [R] |
| Sanft, mittel | 6 bar, 1:2, feiner ([F] [Decent][dpg]) | um 35 s | ja [R] |
| Lever | 94 °C, 1:2,5, 10 s bei 3 bar, dann 9 auf 4 bar ([H] [Werksprofil][limits]) | bis 40 s laut Stufen | ja [R] |
| Turbo | 93 °C, 1:3, 6 bar, viel gröber, kein Vorbrühen ([H] [Werksprofil][limits]). Original: 15 auf 40 g ([M] [Cameron][cameron]) | 14 bis 20 s | mit weniger Milch [R] |
| Kühler Turbo, hell | um 84 °C fallend, höchstens 6 bar, 1:2,2 ([F] [Extractamundo][dpg]) | unter 20 s | eher pur |
| Lungo | 1:3, sonst klassisch, extrem lang wird er hart und bitter ([F] [Gagné][gagne-buch]) | keine Angabe gefunden | möglich |
| Allongé, hell | 1:5, 6 bis 9 bar, deutlich gröber ([F] [Decent][dpg]) | 30 bis 35 s; Rao 25 s bei 15 auf 73 g ([F] [Rao](https://www.scottrao.com/blog/2023/7/24/my-two-week-espresso-education-on-the-road)) | nein |
| Blooming, hell | füllen, 30 s fast ohne Druck, dann 6 bis 9 bar, 1:2, viel feiner ([F] [Decent][dpg]) | 60 bis 70 s | nein |

- **Allongé und Blooming passen nicht zu Milch,** sagt Decent ausdrücklich ([Profile][dpg], [Fragen][dqa]). Das ist für diesen Haushalt die wichtigste Zeile.
- **Grenzen der Series 1:** Sie regelt Druck, nicht Fluss. Allongé und Extractamundo entstehen hier nur über den Mahlgrad. Beim Blooming kann der Druck nicht auf 0, sondern nur auf 1 bar. Wie stark die Temperatur bei `decliningTemp` fällt, ist unbekannt. Diese drei Stile sind auf unserer Maschine ungetestet ([R]).
- **Nicht mit Turbo kalibrieren:** Das Profil liegt absichtlich unter 25 s, die Maschine lehnt es dafür ab ([H] [Mengenstopp][f-vol]).

## 8. Ab wann ist ein Unterschied echt?

| Größe | Streuung bei gleichem Rezept | Beleg |
|---|---|---|
| Laufzeit | höchstens 2,35 s Standardabweichung (mit Spray), zehn Shots, Verteilen und Tampen automatisch | [M] [Socratic][socratic] |
| Laufzeit | „ein paar Sekunden sind völlig normal“ | [H] [Dial-in][f-dial] |
| Ausbeute | 0,03 bis 0,17 Prozentpunkte, dieselben Shots | [M] [Socratic][socratic] |
| Gelöste Menge | im Mittel 2,5 %, höchstens 8,5 % | [M] [TUM][tum] |
| Ertrag Series 1 | keine Messreihe gefunden | offen |
| Geschmack, Urteil zu Hause | keine Messreihe gefunden | offen |

- **Faustregel [R]:** Mit 2,35 s Streuung liegen 95 % aller Paare gleicher Shots bis zu 6,5 s auseinander. Unter 3 s nichts tun, 3 bis 6 s wiederholen, darüber handeln. Eigene Shots liefern bald bessere Grenzen.
- **Duelle:** Wer nichts schmeckt und trotzdem „besser“ oder „schlechter“ wählt, liegt zu 50 % richtig. Ein Sieg ist nur ein Hinweis. Fünf Siege in Folge wären mit rund 3 % kaum noch Zufall ([R]).
- **Deshalb große Schritte beim Geschmack.** Wenn 13 °C Unterschied in einem Blindtest nicht sicher auffielen ([Klotz 2020][klotz]), sind 0,5 °C kein sinnvoller Tipp ([R]).

## Widersprüche auf einen Blick

1. **Spray:** Hendon bis +50 % Zeit, Socratic +1,9 s.
2. **Frische Bohne:** Smrke läuft schneller, Kaffeemacher und Rao langsamer.
3. **Temperatur:** TUM, Klotz und Batali sehen fast nichts, Andueza sieht 92 °C als bestes, Praktiker nutzen sie gegen Säure.
4. **Sehr fein:** Cameron und Perger sehen sinkende Ausbeute. Smrke sieht nur, dass sie nach etwa 40 s nicht weiter steigt ([Smrke 2024][fines]).
5. **Kurze Shots:** Decent weniger Säure, Gagné mehr.
6. **Niedriger Druck:** Fellow und Perger sagen, der Shot läuft länger ([Dial-in][f-dial], [Zeit][bh-time]). Waszkiewicz misst zwischen 4,5 und 11 bar fast gleichen Fluss.
7. **Aufwärmen:** Fellow 2 Minuten, Coffeeness rund 10.
8. **Dosis als Feinregler:** Fellow ja, Perger nein.

## Offen

- Sekunden je Strich, Abstand zwischen Knopf und erstem Tropfen, Streuung des Ertrags: alles nur an den eigenen Geräten messbar. Vorschlag: fünf gleiche Shots, dann zwei mit einem Strich Abstand.
- Wie sich das Verhältnis in 120 bis 180 ml Milch schmeckbar auswirkt. Dazu gibt es nur Meinungen.
- Unsere Tabelle in Abschnitt 2 stammt von einer einzigen Bohne. Dunkle Röstungen lösen sich leichter.
- Die Milchstudien nutzen Filterkaffee und wenig Milch.
- Nicht direkt gelesen: das SCA Freshness Handbook und die Originale von Andueza, Parat-Wilhelms (nur Zusammenfassung). Von Hoffmann fand sich nichts Zitierbares zu Milch oder Temperatur.

## Was in den Skill gehört

1. **Laufzeit zählt ab dem ersten Tropfen.** Gängige Sekundenangaben zählen ab Knopfdruck. Vergleiche nur mit der üblichen Laufzeit des Rezepts, nie mit „25 bis 30 s“.
2. **Prüfe zuerst den echten Ertrag.** Der Stopp schätzt Wasser. Weicht das Gewicht um mehr als 2 g ab, bewerte das Verhältnis auf der Waage und nicht das im Profil.
3. **Vergleiche Zeiten beim selben Gewicht.** Lies die Sekunden bis 36 g aus der Kurve, nicht die Zeit bis zum Stopp.
4. **Unter 3 s Abweichung nichts tun, bei 3 bis 6 s erst wiederholen.** Ein einzelner viel zu langsamer Shot ist oft ein Ausreißer.
5. **Erst Laufzeit, dann Geschmack.** Bei falscher Laufzeit nur den Mahlgrad ändern. Das Urteil über so einen Shot sagt nichts über das Rezept.
6. **Ertrag vor Temperatur.** Bei passender Laufzeit das Verhältnis um 0,3 bis 0,5 ändern. Temperatur zuletzt und um 2 bis 3 °C. Kleinere Schritte schmeckt man nicht.
7. **„Zu schwach“ in Milch heißt nicht „kürzer“.** Weniger Milch oder bis 19 g Dosis machen das Getränk stärker. Das Verhältnis zwischen 1:1,5 und 1:3 kaum.
8. **Kürzer in Milch immer mit feiner koppeln,** damit die Zeit bleibt. Begründe es mit dem Geschmack, nicht mit Stärke.
9. **Bitter ist nicht automatisch überextrahiert.** Es kann auch Stärke oder Röstung sein. Sauer und bitter zugleich heißt eher ungleichmäßig oder zu fein, also gröber oder Puck besser vorbereiten, nicht feiner.
10. **Nenne nie Channeling als sichere Diagnose.** Steigender Fluss am Ende ist normal. Aus der Gewichtskurve folgt höchstens ein Verdacht.
11. **Keine festen Sekunden je Strich behaupten.** Rechne mit der Steigung aus eigenen Shots derselben Bohne. Ohne Daten höchstens ein Strich, und sag, dass er geraten ist.
12. **Drehzahl, Spray und Blasebalg bleiben immer gleich.** Sie wirken wie ein anderer Mahlgrad. Bei einem Zeitsprung zuerst danach fragen.
13. **Alter:** Bis etwa Tag 10 kann der Mahlgrad in beide Richtungen wandern, danach meist feiner. Nachstellen, wenn zwei Shots abweichen, nicht nach Kalender. Nach langem Offenstehen fehlt Aroma, das kein Mahlgrad zurückholt.
14. **Vorbrühen, Druckverlauf und Mahlgrad gehören zusammen.** Länger vorbrühen heißt feiner mahlen. Die Stufen müssen zusammen länger dauern als die erwartete Zeit, sonst endet der Shot zu früh.
15. **Im Entdecker-Modus nur milchtaugliche Stile:** Ristretto, 80er-Espresso, sanfte 6 bar, Lever, Turbo mit wenig Milch. Allongé und Blooming nur für pur. Neue Zeit nennen und die übliche Laufzeit nicht anwenden.

[limits]: https://github.com/giangnguyen1992/coffee-suite/blob/research/machine-limits/docs/research/machine-limits.md
[tum]: https://doi.org/10.3390/foods12152871
[cameron]: https://pages.uoregon.edu/chendon/publications/2020/74.%20Matter,%20Espresso%20extraction.pdf
[klotz]: https://doi.org/10.3390/foods9010036
[batali]: https://doi.org/10.1038/s41598-020-73341-4
[fines]: https://doi.org/10.1038/s41598-024-55831-x
[socratic]: https://socraticcoffee.com/images/uploads/2024/04/RDTWrite-Up_Final.pdf
[gagne-puck]: https://coffeeadastra.com/2021/01/16/a-study-of-espresso-puck-resistance-and-how-puck-preparation-affects-it/
[gagne-buch]: https://decentespresso.com/f/0/gagne_chapter_vevs.pdf
[bh-time]: https://www.baristahustle.com/blog/espresso-recipes-time/
[bh-temp]: https://www.baristahustle.com/temperatures-hidden-effect/
[bh-age]: https://www.baristahustle.com/why-do-espresso-shots-run-faster/
[rao-flow]: https://www.scottrao.com/blog/2018/6/27/flow-profiling-on-the-de1
[dpg]: https://decentespresso.com/profile_guide
[dqa]: https://decentespresso.com/docs/qa_about_profilesquestions_overview
[dpf]: https://decentespresso.com/docs/pressure_vs_flow_profiling_and_how_to_convert_into_an_advanced_shot
[km-v]: https://kaffeemacher.de/en/blogs/kaffeewissen/df64v-rpm
[km-grind]: https://kaffeemacher.de/en/blogs/coffee-knowledge/my-grind-setting
[caf]: https://caffeinally.com/articles/df64v-gen-3-review
[dfg]: https://dfgrinders.com/products/df64v-coffee-grinder
[gd]: https://grinddial.com/grinders/turin-df64-df64
[cness]: https://www.coffeeness.de/en/fellow-espresso-machine-review/
[r-stereo]: https://fellowproducts.com/blogs/brew-talks/fellows-take-on-colombia-el-diviso-estate-by-stereoscope-brew-recipe
[f-dial]: https://help.fellowproducts.com/hc/en-us/articles/46331967861403
[f-first]: https://help.fellowproducts.com/hc/en-us/articles/47232986639515
[f-vol]: https://help.fellowproducts.com/hc/en-us/articles/46995762999707
[f-nerdy]: https://help.fellowproducts.com/hc/en-us/articles/47153476469915
[f-crema]: https://help.fellowproducts.com/hc/en-us/articles/53040199952795
