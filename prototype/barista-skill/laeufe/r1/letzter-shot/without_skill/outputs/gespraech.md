**Giang:** schau dir mal den letzten shot an

> `shot_ansehen` {}

**Claude:** **Der Shot von heute, 8:04 (Kiosk Blend, Flat White), lief sauber.** Er war der Test des App-Tipps „heißer“ (V4).

| | heute (V4) | gestern (V3, deine beste) |
|---|---|---|
| Temperatur | **93 °C** | 92 °C |
| Mahlgrad | 18 | 18 |
| Rein → raus | 18,0 → 38,6 g | 18 → 38,1 g |
| Laufzeit | 28 s | 29 s |

Die Kurven liegen fast übereinander, heute lief es nur minimal schneller. Geändert war im Rezept nur die Temperatur, ein Geschmacksunterschied dürfte also am ehesten daher kommen.

Gestern hattest du Geschmack -1 (etwas sauer) und Stärke -1 (etwas schwach in der Milch). **Wie war er heute im Vergleich: besser, schlechter oder gleich?** Wenn du magst, sag mir auch, wie es mit sauer/bitter und der Stärke war, dann trage ich alles ein.

---

**Giang:** schlechter. geht voll in der milch unter

> `shot_eintragen` {"shot_id":"s-212","duell":"schlechter","staerke":-2}
> `verlauf` {"bohne":"Kiosk Blend","getraenk":"Flat White"}

**Claude:** Eingetragen: **schlechter als gestern, Stärke -2** (geht unter). Zu sauer/bitter habe ich nichts gesetzt.

Die 93 °C haben also nicht geholfen, ich würde zurück auf 92 °C gehen. Bei der Stärke hat bisher vor allem weniger Ertrag etwas gebracht: Von 1:2,6 (-2) auf 1:2,1 ging es auf -1.

**Mein Vorschlag für den nächsten Shot:**
- 18 g rein, **34 g raus** (1:1,9 statt 1:2,1)
- **92 °C**, Mahlgrad 18, Druckverlauf wie gehabt

Damit wird er kräftiger. Er kann aber auch etwas saurer werden, achte also darauf. Falls das passiert, wäre mehr Dosis (19 g) der nächste Hebel.

Soll ich das als Vorschlag in der App speichern?

---

**Giang:** ja mach

> `rezept_vorschlagen` {"person":"Giang","bohne":"Kiosk Blend","getraenk":"Flat White","verhaeltnis":1.9,"temperatur_c":92,"mahlgrad":18,"dosis_g":18,"begruendung":"Kürzeres Verhältnis, weil der Shot in der Milch unterging; zurück auf 92 °C, da 93 °C schlechter war."}

**Claude:** Gespeichert: [Vorschlag ansehen](https://bohnzo.giangnguyen.de/tipp/t-481)

**Flat White, Kiosk Blend:** 18 g rein, ca. 34 g raus, 92 °C, Mahlgrad 18.

Sag nach dem Shot einfach, ob er besser oder schlechter als deine beste Version war und ob er sauer geschmeckt hat.

---

