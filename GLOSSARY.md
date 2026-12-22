# Coffee Suite

Private Web-App für zu Hause, die nach jedem Espresso-Shot Messwerte und Geschmack erfasst und so die Einstellungen pro Person, Bohne und Getränk verbessert.

## Language

**Person**:
Jemand, der Kaffee trinkt und für den eigene **Rezepte** geführt werden. Eine Person hat kein Konto und keinen Login.
_Avoid_: Profil, Nutzer, User, Account

**Gast**:
Eine **Person**, die schnell und mit wenigen Angaben angelegt wurde.
_Avoid_: Gastprofil, Gästekonto

**Rezept**:
Die Einstellungen für genau eine Kombination aus **Person**, Bohne und Getränk. Es besteht aus einer Folge von **Rezeptversionen**.
_Avoid_: Profil, Kaffeeprofil

**Rezeptversion**:
Ein fester Stand eines **Rezepts**, der nie überschrieben wird. Jede Änderung ergibt eine neue Rezeptversion.
_Avoid_: Profilversion, Revision

**Fellow-Profil**:
Das Profil, das auf der Espressomaschine liegt, erzeugt aus einer **Rezeptversion**.
_Avoid_: Profil ohne Zusatz

**Shot**:
Ein Espressobezug mit genau einer **Rezeptversion**, samt Messwerten und Bewertung.
_Avoid_: Bezug, Extraktion
