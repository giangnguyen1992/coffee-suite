**Giang:** schau dir mal den letzten shot an

> `shot_ansehen` {}

**Claude:** **Dein Flat White von heute, 8:04 (Kiosk Blend) lief sauber.**

| | heute (V4, Tipp „heißer“) | gestern (V3, deine beste) |
|---|---|---|
| Temperatur | 93 °C | 92 °C |
| Mahlgrad | 18 | 18 |
| Rein → raus | 18,0 → 38,6 g | 18 → 38,1 g |
| Laufzeit | 28 s | 29 s |

Die Kurven liegen fast übereinander, heute lief es am Ende nur minimal schneller. Ein Geschmacksunterschied dürfte also am ehesten von dem einen Grad kommen.

Gestern hattest du ihn als etwas sauer und etwas zu schwach bewertet. **Wie war er heute, besser, schlechter oder gleich?** Wenn du magst, sag auch kurz was zu sauer/bitter und zur Stärke, dann trage ich es ein.

---

**Giang:** schlechter. geht voll in der milch unter

> `shot_eintragen` {"shot_id":"s-212","duell":"schlechter","staerke":-2}
> `verlauf` {"bohne":"Kiosk Blend","getraenk":"Flat White"}

**Claude:** Eingetragen: **schlechter als gestern, Stärke -2 (geht unter).** Zum Geschmack habe ich nichts gesetzt.

Ich würde zurück auf die 92 °C gehen und **mehr Kaffee ins Sieb** geben:

- **19 g statt 18 g**, Verhältnis bleibt 1:2,1, also ca. 40 g raus
- 92 °C, Mahlgrad 18, Druckverlauf wie gehabt

So landet mehr Kaffee in der Milch. Bisher hat vor allem das kürzere Verhältnis geholfen (von 1:2,6 auf 1:2,1), die Dosis hast du laut Rezeptversionen noch nicht als Hebel genutzt. Mit 19 g kann der Shot etwas langsamer laufen, und viel mehr passt nicht ins Sieb.

**Soll ich das als Vorschlag in der App speichern?**

---

**Giang:** ja mach

> `rezept_vorschlagen` {"person":"Giang","bohne":"Kiosk Blend","getraenk":"Flat White","dosis_g":19,"verhaeltnis":2.1,"temperatur_c":92,"mahlgrad":18,"begruendung":"Mit 93 °C ging er in der Milch unter, deshalb zurück auf 92 °C und mit 19 g mehr Kaffee in die Tasse."}

**Claude:** Gespeichert: **19 g → ca. 40 g, 92 °C, Mahlgrad 18**, Druckverlauf unverändert.

https://bohnzo.giangnguyen.de/tipp/t-481

Sag nach dem Shot, ob er besser oder schlechter als deine beste Version (V3) war und ob er noch in der Milch untergeht.

---

