**Giang:** schau dir mal den letzten shot an

> `shot_ansehen` {}

**Claude:** **Der Shot von heute früh (Kiosk Blend, Flat White) ist ganz normal durchgelaufen.**

| | heute | Vergleich (gestern) |
|---|---|---|
| Ertrag | 38,6 g | 38,1 g |
| Laufzeit | 28 s | 29 s |

War er besser, schlechter oder gleich wie der von gestern? Und kam der Kaffee durch die Milch?

---

**Giang:** schlechter. geht voll in der milch unter

> `shot_eintragen` {"shot_id":"s-212","duell":"schlechter","staerke":-2}
> `verlauf` {"bohne":"Kiosk Blend","person":"Giang"}

**Claude:** **Ich würde den Shot kürzer ziehen, damit er kräftiger wird.**

| | bisher beste (V3) | neu |
|---|---|---|
| Verhältnis | 1:2,1 (38 g) | **1:1,8 (32 g)** |
| Laufzeit etwa | 29 s | 25 s |

Heute war's ein Grad heißer (93 statt 92 °C), also gehen wir zurück auf 92, Mühle bleibt auf 18. Kürzer hat bei der Bohne bisher jedes Mal geholfen, von 47 auf 38 g. Falls er dabei saurer wird (gestern war er schon leicht sauer), ist das der nächste Punkt.

Speichern?

---

**Giang:** ja mach

> `rezept_vorschlagen` {"person":"Giang","bohne":"Kiosk Blend","getraenk":"Flat White","verhaeltnis":1.8,"temperatur_c":92,"mahlgrad":18,"erwartete_laufzeit_s":25,"begruendung":"Kürzer, weil er in der Milch untergeht; Temperatur wieder wie bei der besten Version."}

**Claude:** Gespeichert: https://bohnzo.giangnguyen.de/tipp/t-481

Tipp dort auf „Probieren“, dann stellt die App die Maschine ein. Die Mühle bleibt auf 18.

---

