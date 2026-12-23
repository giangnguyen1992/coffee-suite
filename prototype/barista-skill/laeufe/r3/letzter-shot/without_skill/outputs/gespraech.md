**Giang:** schau dir mal den letzten shot an

> `shot_ansehen` {}

**Claude:** **Dein Flat White von heute, 8:04 (Kiosk Blend, V4 „heißer“)** ist sauber durchgelaufen.

| | heute (V4) | gestern (V3, deine beste) |
|---|---|---|
| Temperatur | **93 °C** | 92 °C |
| Mahlgrad | 18 | 18 |
| Rein → raus | 18,0 → 38,6 g | 18 g → 38,1 g |
| Laufzeit | 28 s | 29 s |

Die Kurven liegen fast übereinander, heute lief es nur minimal schneller. Wenn du einen Unterschied schmeckst, liegt er also am ehesten an der Temperatur.

Gestern hattest du „etwas sauer“ und „etwas schwach“ (jeweils -1) angegeben. **Wie war der heute im Vergleich: besser, schlechter oder gleich?** Und falls du magst: wie bei Säure und Stärke?

---

**Giang:** schlechter. geht voll in der milch unter

> `shot_eintragen` {"shot_id":"s-212","duell":"schlechter","staerke":-2}
> `verlauf` {"bohne":"Kiosk Blend","getraenk":"Flat White"}

**Claude:** Eingetragen: **schlechter als V3, Stärke -2 (geht unter)**. V3 mit 92 °C bleibt damit deine beste Version.

**Mein Vorschlag für den nächsten Flat White:** V3, aber mit **19 g statt 18 g**.

- 92 °C, Mahlgrad 18
- 1:2,1, also etwa **40 g raus**
- gleiches Druckprofil

So landet mehr Kaffee in der Tasse, bei gleicher Milchmenge. 19 g ist ungefähr das Maximum fürs Sieb, und der Shot kann dadurch etwas länger laufen.

Die Alternative wäre, bei 18 g zu bleiben und kürzer zu ziehen (1:1,8, etwa 32 g). Der Weg von 1:2,6 auf 1:2,1 hat dir bei der Stärke schon geholfen. Kürzer kann aber auch saurer werden, und das war gestern schon leicht der Fall.

**Soll ich die 19-g-Variante als Tipp in der App speichern?**

---

**Giang:** ja mach

> `rezept_vorschlagen` {"person":"Giang","bohne":"Kiosk Blend","getraenk":"Flat White","dosis_g":19,"verhaeltnis":2.1,"temperatur_c":92,"mahlgrad":18,"begruendung":"Ging in der Milch unter: 1 g mehr Kaffee bei gleichem Verhältnis, zurück auf 92 °C."}

**Claude:** Gespeichert: [Tipp in der App öffnen](https://bohnzo.giangnguyen.de/tipp/t-481)

**Kiosk Blend, Flat White:** 19 g rein, etwa 40 g raus, 92 °C, Mahlgrad 18, Druckprofil wie bisher.

Lass den Mahlgrad beim ersten Versuch auf 18, auch wenn der Shot etwas länger läuft. Sag mir danach, ob er besser war als V3 und wie es mit Stärke und Säure aussieht.

---

