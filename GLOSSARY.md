# Bohnzo

Private web app for the home that records measurements and taste after every espresso shot and so improves the settings per person, bean and drink.

## Language

**Person**:
Someone who drinks coffee and for whom separate **Recipes** are kept. A person has no account and no login.
_German_: Person
_Avoid_: Profile, User, Account

**Figure**:
The drawn coffee figure that a **Person** appears as in the app, such as the bean or the moka pot. A figure belongs to at most one person.
_German_: Figur
_Avoid_: Avatar, Character, Emoji

**Mood**:
How a **Figure** stands there at the moment because something has happened in the app: it is waiting, the **Shot** is running, it is asking, it has won, it had bad luck or it is asleep.
_German_: Stimmung
_Avoid_: Emotion, Feeling

**Quirk**:
A small movement that a **Figure** makes by itself while it waits, such as yawning or waving. It does not change the **Mood**.
_German_: Macke
_Avoid_: Tic, Animation, Idle

**Bohnzo**:
The name of the app and its mascot, a raspberry-red bean with a big mouth. Bohnzo is not a **Figure**: no **Person** can choose him, and he does not speak.
_German_: Bohnzo
_Avoid_: Bonzo, Avatar, Coach

**Drink**:
Milk drink or espresso; there are no others per **Person** and **Bean**. Whether a milk drink becomes a flat white, a cappuccino or a latte is decided only by the amount of milk, and that is not part of the **Recipe**. **Shots** from the time when these were three drinks keep their name.
_German_: Getränk
_Avoid_: Flat white, cappuccino and latte as separate drinks

**Recipe**:
The settings for exactly one combination of **Person**, bean and drink. It consists of a sequence of **Recipe versions**.
_German_: Rezept
_Avoid_: Profile, Coffee profile

**Recipe version**:
A fixed state of a **Recipe** that is never overwritten. Every change results in a new recipe version.
_German_: Rezeptversion
_Avoid_: Profile version, Revision

**Fellow profile**:
The profile on the espresso machine for exactly one **Person** and one drink. It only ever contains the most recently tapped **Recipe version** and gets overwritten.
_German_: Fellow-Profil
_Avoid_: Profile without a qualifier, Preset, Slot

**Shot**:
One espresso pull with exactly one **Recipe version**, including its measurements and rating.
_German_: Shot
_Avoid_: Pull, Extraction

**Botched**:
A **Shot** that a **Person** has discarded because something went wrong. It stays in the history but counts neither for a **Duel** nor for the **Grind setting**.
_German_: Verunglückt
_Avoid_: Invalid, Failed

**Rejected shot**:
A recorded **Shot** that the server does not accept; it exists only on the device until it is accepted after all or the **Person** discards it. A shot marked as **Botched** is in the history, a rejected one is not.
_German_: Abgelehnter Shot
_Avoid_: Invalid shot, Discarded shot

**Outlier**:
A **Shot** whose **Flow time** is far off the **Usual flow time**; the app determines this, not a person. It does not result in a **Duel** unless the person lets it count, but it has a say when it comes to the **Grind setting**.
_German_: Auffällig
_Avoid_: Botched, Suspicious, Anomaly

**Order**:
A **Person** has tapped a drink, but the **Shot** for it is not settled yet. It becomes the shot, ends with “Gab keinen” or expires.
_German_: Bestellung
_Avoid_: Job, Selection, Session

**Late submission**:
The kitchen device sends a recorded **Shot** later on its own because there was no connection when the shot ended. Backfill (“Nachtragen”), by contrast, means that a **Person** types in the values.
_German_: Nachreichen
_Avoid_: Synchronize, Upload

**Fallback note**:
What the kitchen device shows without a connection: for every **Person** the **Fellow profile** including **Grind setting** and dose, as it was last on the machine.
_German_: Notzettel
_Avoid_: Offline mode, Emergency page

**Bean**:
A kind of coffee from a roaster that has one card in the bean catalog. It stays the same when it is bought again.
_German_: Bohne
_Avoid_: Variety, Coffee

**Origin**:
The countries or **Macro-regions** that a **Bean** comes from: several for a blend, none if the pouch does not say. Where a **Recipe** or a **Recipe version** came from is its **Provenance** instead.
_German_: Herkunft
_Avoid_: Source, Growing area

**Provenance**:
For a **Recipe**, where its beginning came from, for example from the other **Person**; for a **Recipe version**, how exactly this state came about, for example by hand or from a **Tip**. A new recipe version does not change the provenance of the recipe. Where a **Bean** comes from is its **Origin** instead.
_German_: Herkunft
_Avoid_: Source, Lineage

**Macro-region**:
Central America, South America, Africa or Asia and the Pacific as the **Origin** when the pouch does not name an exact country. It is not a **Coffee country** and gives way as soon as a country from it is known.
_German_: Großregion
_Avoid_: Region without a qualifier, Continent

**Growing region**:
An area within a country where coffee grows, such as Sidamo in Ethiopia. A **Bean** can come from several.
_German_: Anbauregion
_Avoid_: Region without a qualifier, Growing area

**Coffee country**:
A country with a place in the album: one of the 26 fixed ones or one from which a **Bean** is already in the catalog. It counts as collected as soon as a **Bean** has this **Origin**.
_German_: Kaffeeland
_Avoid_: Producing country, Sticker

**Country group**:
One of the four groups by which the album and the world map arrange the coffee countries: America, Africa, Asia and the Pacific, or “Weitere Länder” for every **Coffee country** outside the 26 fixed ones. Unlike a **Macro-region**, it is never an **Origin**; the world map has a button only for the three named ones.
_German_: Erdteil
_Avoid_: Continent, Macro-region

**Map spot**:
A point on the world map where a pouch of **Beans** can stand: a **Coffee country**, a **Macro-region** as a raft or the **Flotsam**.
_German_: Ort
_Avoid_: Place, Destination

**Flotsam**:
The **Beans** without an **Origin**. On the world map they float together at one **Map spot** in the sea.
_German_: Treibgut
_Avoid_: Unknown, Other

**Country guide**:
What the app tells about a country or a **Macro-region**: a tagline, the approximate shares of arabica and robusta in what is grown, the typical taste as text and as a radar chart with six corners, the **Growing regions** and the **Curios**. It describes the country, not the **Beans** in the catalog.
_German_: Landeskunde
_Avoid_: Country info, Fact sheet, Wiki

**Curio**:
A single surprising, documented story from the **Country guide** with a short heading of its own. A legend is recognizable as such.
_German_: Fundstück
_Avoid_: Fact, Fun fact, Trivia

**Bag**:
A single purchased pouch of a **Bean**, with its own roast date, that has to be **dialed in** anew.
_German_: Packung
_Avoid_: Pouch, Package, Batch

**Grind setting**:
The number that the grinder is set to for a **Recipe**. Higher is coarser; a number that is only suggested is not a grind setting yet.
_German_: Mahlgrad
_Avoid_: Grind size, Grind level

**Grind shift**:
The **Grind settings** of all **Recipes** of a **Bean** change by the same number of notches because the bean is aging or a new **Bag** is open.
_German_: Mitrücken
_Avoid_: Synchronize, Shared grind setting

**Dialed in**:
A **Bag** whose **Grind settings** are right because a **Shot** ran through in the right time or a **Person** confirmed it with “Passt so”.
_German_: Eingemahlen
_Avoid_: Adjusted, Calibrated

**Flow time**:
The time of a **Shot** from the first drop to the end. The seconds on the machine's display are longer because they count from the press of the button.
_German_: Laufzeit
_Avoid_: Shot time, Extraction time

**Zero point**:
The weight at which the scale stood still for one second before the **Shot**, usually the empty cup. What is added during the shot counts from there as yield.
_German_: Nullpunkt
_Avoid_: Empty weight, Tare as a number

**Tare**:
Someone taps “Tara” in the app, and the scale sets its display to 0. After that a new **Zero point** applies; while a **Shot** is running, taring is not possible.
_German_: Tarieren
_Avoid_: Calibrate, Reset

**Scale state**:
What the scale is reporting right now: ready at the **Zero point**, unsteady, dripping or running. It applies only to the latest measurement and is never saved.
_German_: Lage
_Avoid_: Status, Phase

**Usual flow time**:
The **Flow time** that is considered right in a **Recipe** for a particular **Grind setting**, dose and pressure curve. An attempt with other values does not change it.
_German_: Übliche Laufzeit
_Avoid_: Target time, Normal time

**Open bean**:
A **Bean** of which a **Bag** is currently open. It applies to all **Persons**; normally there is exactly one, rarely two.
_German_: Offene Bohne
_Avoid_: Active bean, Current bean

**Best recipe version**:
The **Recipe version** that currently applies in a **Recipe** because it won or survived the last **Duel** or was chosen by hand. At the beginning it is the first one.
_German_: Beste Rezeptversion
_Avoid_: Current version, Champion, Best recipe

**Duel**:
A **Person**'s judgment whether a **Shot** with a new **Recipe version** was better than, worse than or the same as the **Comparison shot**. Anyone who does not remember gives no judgment, and then there is no duel.
_German_: Duell
_Avoid_: Star rating, Comparison without a qualifier

**Comparison shot**:
The most recent valid **Shot** with the **Best recipe version**, against which a new shot competes in the **Duel**.
_German_: Vergleichs-Shot
_Avoid_: Reference, Last shot, Best shot

**Tip**:
The next change to a **Recipe**, suggested by the app according to fixed rules or by Claude. A suggestion in **Explorer mode** or for a **Grind shift** is not a tip.
_German_: Tipp
_Avoid_: Recommendation, Suggestion without a qualifier

**Starting suggestion**:
Claude's values for the first **Recipe** of a **Bean**, one each for milk drink and espresso. It applies as soon as someone taps the drink with this bean for the first time and the drink does not take over a recipe from another **Person**; after that it no longer changes anything.
_German_: Startvorschlag
_Avoid_: Tip, Starting values

**Explorer mode**:
At their own request, a **Person** drinks a **Recipe version** that deliberately differs strongly from the **Best recipe version**.
_German_: Entdecker-Modus
_Avoid_: Experiment, Mode without a qualifier

**Review**:
What a **Person** says about the **Bean** for a **Bag**: its position on the **Taste map** and a **Rebuy verdict**. It judges the bean, whereas a **Duel** judges only **Recipe versions** of the same bean.
_German_: Zeugnis
_Avoid_: Rating, Stars, Grade

**Rebuy verdict**:
A **Person**'s answer to whether they would buy a **Bean** again: “Immer wieder”, “Gern mal” or “Nicht nochmal”.
_German_: Kaufurteil
_Avoid_: Rating, Verdict without a qualifier

**Dream bean**:
A **Bean** that a **Person** has given “Immer wieder” for their two most recent **Bags**. Each person can have several.
_German_: Traumbohne
_Avoid_: Favorite bean, Best bean

**Taste map**:
The area on which each **Person** places their **Beans** by how they taste: chocolaty and nutty to fruity and floral, mild to strong.
_German_: Geschmackskarte
_Avoid_: Geographic map, Chart; not the world map

**Favorite corner**:
The part of the **Taste map** that holds the **Beans** that a **Person** would buy “Immer wieder”.
_German_: Lieblingsecke
_Avoid_: Sweet spot, Target area

**Taste portrait**:
Claude's short text about what a **Person** likes the taste of and what is still uncertain, based on their **Reviews**.
_German_: Geschmackssteckbrief
_Avoid_: Profile, Taste profile
