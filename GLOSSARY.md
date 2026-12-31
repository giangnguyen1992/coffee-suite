# Bohnzo

Private Web-App für zu Hause, die nach jedem Espresso-Shot Messwerte und Geschmack erfasst und so die Einstellungen pro Person, Bohne und Getränk verbessert.

## Language

**Person**:
Jemand, der Kaffee trinkt und für den eigene **Rezepte** geführt werden. Eine Person hat kein Konto und keinen Login.
_Avoid_: Profil, Nutzer, User, Account

**Figur**:
Die gezeichnete Kaffee-Figur, als die eine **Person** in der App auftritt, etwa die Bohne oder die Mokkakanne. Eine Figur gehört höchstens einer Person.
_Avoid_: Avatar, Charakter, Emoji

**Stimmung**:
Wie eine **Figur** gerade dasteht, weil in der App etwas passiert ist: sie wartet, der **Shot** läuft, sie fragt, sie hat gewonnen, sie hatte Pech oder sie schläft.
_Avoid_: Emotion, Laune, Zustand

**Macke**:
Eine kleine Bewegung, die eine **Figur** von selbst macht, während sie wartet, etwa gähnen oder winken. Sie ändert die **Stimmung** nicht.
_Avoid_: Tick, Animation, Idle

**Bohnzo**:
Der Name der App und ihr Maskottchen, eine himbeerrote Bohne mit Maul. Bohnzo ist keine **Figur**: Keine **Person** kann ihn wählen, und er spricht nicht.
_Avoid_: Bonzo, Avatar, Coach

**Getränk**:
Milchgetränk oder Espresso, mehr gibt es je **Person** und **Bohne** nicht. Ob ein Milchgetränk ein Flat White, ein Cappuccino oder ein Latte wird, entscheidet nur die Milchmenge, und die gehört nicht zum **Rezept**. **Shots** aus der Zeit, als das drei Getränke waren, behalten ihren Namen.
_Avoid_: Flat White, Cappuccino und Latte als eigene Getränke

**Rezept**:
Die Einstellungen für genau eine Kombination aus **Person**, Bohne und Getränk. Es besteht aus einer Folge von **Rezeptversionen**.
_Avoid_: Profil, Kaffeeprofil

**Rezeptversion**:
Ein fester Stand eines **Rezepts**, der nie überschrieben wird. Jede Änderung ergibt eine neue Rezeptversion.
_Avoid_: Profilversion, Revision

**Fellow-Profil**:
Das Profil auf der Espressomaschine für genau eine **Person** und ein Getränk. Es enthält immer nur die zuletzt angetippte **Rezeptversion** und wird überschrieben.
_Avoid_: Profil ohne Zusatz, Platz, Slot

**Shot**:
Ein Espressobezug mit genau einer **Rezeptversion**, samt Messwerten und Bewertung.
_Avoid_: Bezug, Extraktion

**Verunglückt**:
Ein **Shot**, den eine **Person** verworfen hat, weil etwas schiefging. Er bleibt im Verlauf, zählt aber weder für ein **Duell** noch für den **Mahlgrad**.
_Avoid_: ungültig, fehlgeschlagen

**Abgelehnter Shot**:
Ein aufgezeichneter **Shot**, den der Server nicht annimmt; er liegt nur auf dem Gerät, bis er doch angenommen wird oder die **Person** ihn verwirft. Ein Shot, der als **Verunglückt** markiert ist, steht im Verlauf, ein abgelehnter nicht.
_Avoid_: ungültiger Shot, verworfener Shot

**Auffällig**:
Ein **Shot**, dessen **Laufzeit** weit neben der **üblichen Laufzeit** liegt; das stellt die App fest, keine Person. Er ergibt kein **Duell**, außer die Person lässt ihn zählen, spricht aber mit, wenn es um den **Mahlgrad** geht.
_Avoid_: verunglückt, verdächtig, unsauber

**Bestellung**:
Eine **Person** hat ein Getränk angetippt, aber der **Shot** dazu steht noch nicht fest. Sie wird zum Shot, endet mit „Gab keinen“ oder verfällt.
_Avoid_: Auftrag, Auswahl, Session

**Nachreichen**:
Das Küchengerät schickt einen aufgezeichneten **Shot** später von selbst, weil beim Ende die Verbindung fehlte. Nachtragen heißt dagegen, dass eine **Person** die Werte eintippt.
_Avoid_: synchronisieren, hochladen

**Notzettel**:
Was ohne Verbindung am Küchengerät steht: für jede **Person** das **Fellow-Profil** samt **Mahlgrad** und Dosis, wie es zuletzt auf der Maschine lag.
_Avoid_: Offline-Modus, Notfallseite

**Bohne**:
Eine Kaffeesorte einer Rösterei, die im Bohnenkatalog als eine Karte steht. Sie bleibt dieselbe, wenn man sie nachkauft.
_Avoid_: Sorte, Kaffee

**Herkunft**:
Die Länder oder **Großregionen**, aus denen eine **Bohne** stammt, bei einer Mischung mehrere, ohne Angabe auf der Tüte keine. Beim **Rezept** heißt Herkunft dagegen, woher sein Anfang kam, etwa von der anderen **Person**, und bei der **Rezeptversion**, wie genau dieser Stand entstand, etwa von Hand oder aus einem **Tipp**; eine neue Rezeptversion ändert die Herkunft des Rezepts nicht.
_Avoid_: Ursprung, Anbaugebiet

**Großregion**:
Mittelamerika, Südamerika, Afrika oder Asien und Pazifik als **Herkunft**, wenn auf der Tüte kein genaues Land steht. Sie ist kein **Kaffeeland** und weicht, sobald ein Land aus ihr bekannt ist.
_Avoid_: Region ohne Zusatz, Kontinent

**Anbauregion**:
Ein Gebiet innerhalb eines Landes, in dem Kaffee wächst, etwa Sidamo in Äthiopien. Eine **Bohne** kann aus mehreren kommen.
_Avoid_: Region ohne Zusatz, Anbaugebiet

**Kaffeeland**:
Ein Land mit einem Platz im Sammelalbum: eines der 26 festen oder eines, aus dem schon eine **Bohne** im Katalog steht. Es zählt als gesammelt, sobald eine **Bohne** diese **Herkunft** hat.
_Avoid_: Anbauland, Sticker

**Erdteil**:
Eine der vier Gruppen, nach denen Album und Weltkarte die Kaffeeländer ordnen: Amerika, Afrika, Asien und Pazifik oder „Weitere Länder“ für jedes **Kaffeeland** außerhalb der 26 festen. Anders als eine **Großregion** ist er nie eine **Herkunft**; die Weltkarte hat nur für die drei benannten einen Knopf.
_Avoid_: Kontinent, Großregion

**Ort**:
Eine Stelle auf der Weltkarte, an der eine Tüte mit **Bohnen** stehen kann: ein **Kaffeeland**, eine **Großregion** als Floß oder das **Treibgut**.
_Avoid_: Platz, Ziel

**Treibgut**:
Die **Bohnen** ohne **Herkunft**. Auf der Weltkarte schwimmen sie zusammen an einem **Ort** im Meer.
_Avoid_: Unbekannte, Sonstige

**Landeskunde**:
Was die App über ein Land oder eine **Großregion** erzählt: ein Spruch, der ungefähre Anteil von Arabica und Robusta am Anbau, der typische Geschmack als Text und als Netz mit sechs Ecken, die **Anbauregionen** und die **Fundstücke**. Sie beschreibt das Land, nicht die **Bohnen** im Katalog.
_Avoid_: Länderinfo, Steckbrief, Wiki

**Fundstück**:
Eine einzelne überraschende, belegte Geschichte aus der **Landeskunde** mit einer eigenen kurzen Überschrift. Eine Legende ist als solche erkennbar.
_Avoid_: Fakt, Funfact, Trivia

**Packung**:
Eine einzelne gekaufte Tüte einer **Bohne**, mit eigenem Röstdatum, die neu **eingemahlen** werden muss.
_Avoid_: Tüte, Charge, Beutel

**Mahlgrad**:
Die Zahl, auf die die Mühle für ein **Rezept** gestellt wird. Höher ist gröber; eine nur vorgeschlagene Zahl ist noch kein Mahlgrad.
_Avoid_: Mahlstufe, Mahleinstellung

**Mitrücken**:
Die **Mahlgrade** aller **Rezepte** einer **Bohne** ändern sich um gleich viele Striche, weil die Bohne altert oder eine neue **Packung** offen ist.
_Avoid_: synchronisieren, gemeinsamer Mahlgrad

**Eingemahlen**:
Eine **Packung**, deren **Mahlgrade** passen, weil ein **Shot** in der richtigen Zeit durchlief oder eine **Person** das mit „Passt so“ bestätigt hat.
_Avoid_: eingestellt, kalibriert

**Laufzeit**:
Die Zeit eines **Shots** vom ersten Tropfen bis zum Ende. Die Sekunden am Display der Maschine sind länger, weil sie ab dem Knopfdruck zählen.
_Avoid_: Shot-Zeit, Bezugszeit

**Nullpunkt**:
Das Gewicht, bei dem die Waage vor dem **Shot** eine Sekunde lang ruhig stand, meist die leere Tasse. Was im Shot dazukommt, zählt ab dort als Ertrag.
_Avoid_: Leergewicht, Tara als Zahl

**Tarieren**:
Jemand tippt in der App auf „Tara“, und die Waage stellt ihre Anzeige auf 0. Danach gilt ein neuer **Nullpunkt**; während ein **Shot** läuft, geht es nicht.
_Avoid_: kalibrieren, zurücksetzen

**Lage**:
Was die Waage gerade meldet: bereit am **Nullpunkt**, unruhig, tropft oder läuft. Sie gilt nur für den letzten Messwert, gespeichert wird sie nie.
_Avoid_: Status, Phase

**Übliche Laufzeit**:
Die **Laufzeit**, die bei einem **Rezept** für einen bestimmten **Mahlgrad**, eine Dosis und einen Druckverlauf als passend gilt. Ein Versuch mit anderen Werten verändert sie nicht.
_Avoid_: Soll-Zeit, normale Zeit

**Offene Bohne**:
Eine **Bohne**, von der gerade eine **Packung** offen ist. Sie gilt für alle **Personen**; normalerweise ist es genau eine, selten zwei.
_Avoid_: aktive Bohne, aktuelle Bohne

**Beste Rezeptversion**:
Die **Rezeptversion**, die in einem **Rezept** gerade gilt, weil sie das letzte **Duell** gewonnen oder überstanden hat oder von Hand gewählt wurde. Am Anfang ist es die erste.
_Avoid_: aktuelle Version, Champion, Bestes Rezept

**Duell**:
Das Urteil einer **Person**, ob ein **Shot** mit einer neuen **Rezeptversion** besser, schlechter oder gleich war wie der **Vergleichs-Shot**. Wer sich nicht erinnert, gibt kein Urteil ab, dann gibt es kein Duell.
_Avoid_: Bewertung mit Sternen, Vergleich ohne Zusatz

**Vergleichs-Shot**:
Der jüngste gültige **Shot** mit der **besten Rezeptversion**, gegen den ein neuer Shot im **Duell** antritt.
_Avoid_: Referenz, letzter Shot, bester Shot

**Tipp**:
Die nächste Änderung an einem **Rezept**, vorgeschlagen von der App nach festen Regeln oder von Claude. Ein Vorschlag im **Entdecker-Modus** oder zum **Mitrücken** ist kein Tipp.
_Avoid_: Empfehlung, Vorschlag ohne Zusatz

**Startvorschlag**:
Claudes Werte für das erste **Rezept** einer **Bohne**, je einer für Milchgetränk und Espresso. Er gilt, sobald jemand das Getränk zum ersten Mal mit dieser Bohne antippt und es kein Rezept einer anderen **Person** übernimmt; danach ändert er nichts mehr.
_Avoid_: Tipp, Startwerte

**Entdecker-Modus**:
Eine **Person** trinkt auf eigenen Wunsch eine **Rezeptversion**, die bewusst stark von der **besten Rezeptversion** abweicht.
_Avoid_: Experiment, Modus ohne Zusatz

**Zeugnis**:
Was eine **Person** zu einer **Packung** über die **Bohne** sagt: ihre Stelle auf der **Geschmackskarte** und ein **Kaufurteil**. Es bewertet die Bohne, ein **Duell** dagegen nur **Rezeptversionen** derselben Bohne.
_Avoid_: Bewertung, Sterne, Note

**Kaufurteil**:
Die Antwort einer **Person**, ob sie eine **Bohne** wieder kaufen würde: „Immer wieder“, „Gern mal“ oder „Nicht nochmal“.
_Avoid_: Bewertung, Urteil ohne Zusatz

**Traumbohne**:
Eine **Bohne**, der eine **Person** bei ihren zwei jüngsten **Packungen** „Immer wieder“ gegeben hat. Jede Person kann mehrere haben.
_Avoid_: Lieblingsbohne, beste Bohne

**Geschmackskarte**:
Die Fläche, auf der jede **Person** ihre **Bohnen** danach einordnet, wie sie schmecken: schokoladig und nussig bis fruchtig und blumig, mild bis kräftig.
_Avoid_: Landkarte, Diagramm; nicht die Weltkarte

**Lieblingsecke**:
Der Bereich der **Geschmackskarte**, in dem die **Bohnen** liegen, die eine **Person** „Immer wieder“ kaufen würde.
_Avoid_: Sweet Spot, Zielbereich

**Geschmackssteckbrief**:
Claudes kurzer Text darüber, was einer **Person** schmeckt und was noch unsicher ist, gestützt auf ihre **Zeugnisse**.
_Avoid_: Profil, Geschmacksprofil
