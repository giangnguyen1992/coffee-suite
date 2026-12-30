CREATE TABLE person (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	kuerzel TEXT NOT NULL UNIQUE,
	figur TEXT UNIQUE
) STRICT;

CREATE TABLE bohne (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	roestgrad TEXT NOT NULL,
	roesterei TEXT,
	arabica_anteil INTEGER,
	entkoffeiniert INTEGER NOT NULL,
	geschmackswoerter TEXT NOT NULL,
	shoplink TEXT,
	pastellfarbe TEXT NOT NULL,
	aufbereitung TEXT,
	region TEXT,
	varietaet TEXT,
	anbauhoehe TEXT,
	quelle TEXT NOT NULL,
	angelegt_am TEXT NOT NULL
) STRICT;

CREATE TABLE bohne_land (
	bohne_id INTEGER NOT NULL REFERENCES bohne (id),
	land TEXT NOT NULL,
	PRIMARY KEY (bohne_id, land)
) STRICT;

CREATE TABLE bohne_bild (
	bohne_id INTEGER NOT NULL UNIQUE REFERENCES bohne (id),
	bild BLOB NOT NULL,
	medientyp TEXT NOT NULL,
	geaendert_am TEXT NOT NULL
) STRICT;

CREATE TABLE startvorschlag (
	bohne_id INTEGER NOT NULL REFERENCES bohne (id),
	art TEXT NOT NULL,
	dosis REAL NOT NULL,
	verhaeltnis REAL NOT NULL,
	temperatur REAL NOT NULL,
	druckverlauf TEXT NOT NULL,
	begruendung TEXT NOT NULL,
	angelegt_am TEXT NOT NULL,
	PRIMARY KEY (bohne_id, art)
) STRICT;

CREATE TABLE packung (
	id INTEGER PRIMARY KEY,
	bohne_id INTEGER NOT NULL REFERENCES bohne (id),
	angelegt_am TEXT NOT NULL,
	roestdatum TEXT,
	geoeffnet_am TEXT,
	leer_am TEXT,
	eingemahlen_am TEXT,
	eingemahlen_grund TEXT,
	eingemahlen_shot_id TEXT REFERENCES shot (id)
) STRICT;

CREATE UNIQUE INDEX packung_offen ON packung (bohne_id)
WHERE geoeffnet_am IS NOT NULL AND leer_am IS NULL;

CREATE TABLE mahlgrad_aenderung (
	id INTEGER PRIMARY KEY,
	packung_id INTEGER NOT NULL REFERENCES packung (id),
	von REAL,
	auf REAL NOT NULL,
	person_id INTEGER REFERENCES person (id),
	quelle TEXT NOT NULL,
	grund TEXT NOT NULL,
	shot_id TEXT REFERENCES shot (id),
	geaendert_am TEXT NOT NULL
) STRICT;

CREATE TABLE mahlgrad_vorschlag (
	id INTEGER PRIMARY KEY,
	packung_id INTEGER NOT NULL REFERENCES packung (id),
	striche REAL NOT NULL,
	herkunft TEXT NOT NULL,
	begruendung TEXT NOT NULL,
	shot_id TEXT REFERENCES shot (id),
	zustand TEXT NOT NULL,
	angelegt_am TEXT NOT NULL
) STRICT;

CREATE UNIQUE INDEX mahlgrad_vorschlag_offen ON mahlgrad_vorschlag (packung_id)
WHERE zustand = 'offen';

CREATE TABLE rezept (
	id INTEGER PRIMARY KEY,
	person_id INTEGER NOT NULL REFERENCES person (id),
	bohne_id INTEGER NOT NULL REFERENCES bohne (id),
	getraenk TEXT NOT NULL,
	herkunft TEXT NOT NULL,
	start_rezeptversion_id INTEGER REFERENCES rezeptversion (id),
	angelegt_am TEXT NOT NULL,
	UNIQUE (person_id, bohne_id, getraenk)
) STRICT;

CREATE TABLE rezeptversion (
	id INTEGER PRIMARY KEY,
	rezept_id INTEGER NOT NULL REFERENCES rezept (id),
	nummer INTEGER NOT NULL,
	vorgaenger_id INTEGER REFERENCES rezeptversion (id),
	dosis REAL NOT NULL,
	verhaeltnis REAL NOT NULL,
	temperatur REAL NOT NULL,
	druckverlauf TEXT NOT NULL,
	mahlgrad_abstand REAL NOT NULL,
	herkunft TEXT NOT NULL,
	begruendung TEXT,
	erwartete_laufzeit REAL,
	angelegt_am TEXT NOT NULL,
	abgelehnt_am TEXT,
	UNIQUE (rezept_id, nummer)
) STRICT;

CREATE TRIGGER rezeptversion_nie_aendern
BEFORE UPDATE ON rezeptversion
WHEN (
	OLD.id, OLD.rezept_id, OLD.nummer, OLD.vorgaenger_id, OLD.dosis, OLD.verhaeltnis,
	OLD.temperatur, OLD.druckverlauf, OLD.mahlgrad_abstand, OLD.herkunft, OLD.begruendung,
	OLD.erwartete_laufzeit, OLD.angelegt_am
) IS NOT (
	NEW.id, NEW.rezept_id, NEW.nummer, NEW.vorgaenger_id, NEW.dosis, NEW.verhaeltnis,
	NEW.temperatur, NEW.druckverlauf, NEW.mahlgrad_abstand, NEW.herkunft, NEW.begruendung,
	NEW.erwartete_laufzeit, NEW.angelegt_am
)
BEGIN
	SELECT RAISE(ABORT, 'Eine Rezeptversion wird nie geändert');
END;

CREATE TRIGGER rezeptversion_nie_ersetzen
BEFORE INSERT ON rezeptversion
WHEN EXISTS (
	SELECT 1 FROM rezeptversion
	WHERE id = NEW.id OR (rezept_id = NEW.rezept_id AND nummer = NEW.nummer)
)
BEGIN
	SELECT RAISE(ABORT, 'Diese Rezeptversion gibt es schon');
END;

CREATE TABLE beste_wechsel (
	id INTEGER PRIMARY KEY,
	rezeptversion_id INTEGER NOT NULL REFERENCES rezeptversion (id),
	grund TEXT NOT NULL,
	shot_id TEXT REFERENCES shot (id),
	duell_id INTEGER REFERENCES duell (id),
	gewechselt_am TEXT NOT NULL
) STRICT;

CREATE TABLE bestellung (
	id INTEGER PRIMARY KEY,
	person_id INTEGER NOT NULL REFERENCES person (id),
	rezeptversion_id INTEGER NOT NULL REFERENCES rezeptversion (id),
	packung_id INTEGER NOT NULL REFERENCES packung (id),
	angetippt_am TEXT NOT NULL,
	zustand TEXT NOT NULL
) STRICT;

CREATE UNIQUE INDEX bestellung_aktiv ON bestellung (zustand)
WHERE zustand = 'aktiv';

CREATE TABLE shot (
	id TEXT PRIMARY KEY NOT NULL,
	rezeptversion_id INTEGER NOT NULL REFERENCES rezeptversion (id),
	packung_id INTEGER NOT NULL REFERENCES packung (id),
	bestellung_id INTEGER UNIQUE REFERENCES bestellung (id),
	zeitpunkt TEXT NOT NULL,
	mahlgrad REAL NOT NULL,
	dosis REAL NOT NULL,
	ertrag REAL,
	laufzeit REAL,
	sekunden_display REAL,
	werte_von TEXT NOT NULL,
	staerke INTEGER,
	geschmack INTEGER,
	verunglueckt INTEGER NOT NULL,
	kein_shot INTEGER NOT NULL,
	nur_verlauf INTEGER NOT NULL,
	quelle TEXT NOT NULL
) STRICT;

CREATE TABLE kurve (
	shot_id TEXT PRIMARY KEY NOT NULL REFERENCES shot (id),
	punkte TEXT NOT NULL
) STRICT;

CREATE TABLE duell (
	id INTEGER PRIMARY KEY,
	shot_id TEXT NOT NULL UNIQUE REFERENCES shot (id),
	vergleichs_shot_id TEXT NOT NULL REFERENCES shot (id),
	urteil TEXT,
	beantwortet_am TEXT,
	folge TEXT,
	zaehlt INTEGER NOT NULL,
	zaehlt_grund TEXT,
	zaehlt_doch INTEGER NOT NULL,
	quelle TEXT NOT NULL
) STRICT;

CREATE TABLE uebliche_laufzeit (
	id INTEGER PRIMARY KEY,
	shot_id TEXT NOT NULL REFERENCES shot (id),
	grund TEXT NOT NULL,
	gesetzt_am TEXT NOT NULL
) STRICT;

CREATE TABLE fellow_profil (
	person_id INTEGER NOT NULL REFERENCES person (id),
	getraenk TEXT NOT NULL,
	fellow_id TEXT NOT NULL UNIQUE,
	rezeptversion_id INTEGER REFERENCES rezeptversion (id),
	angetippt_am TEXT NOT NULL,
	PRIMARY KEY (person_id, getraenk)
) STRICT;

CREATE TABLE zeugnis (
	person_id INTEGER NOT NULL REFERENCES person (id),
	packung_id INTEGER NOT NULL REFERENCES packung (id),
	schokoladig_fruchtig REAL,
	mild_kraeftig REAL,
	kaufurteil TEXT,
	spaeter_gesagt INTEGER NOT NULL,
	wird_gefragt INTEGER NOT NULL,
	quelle TEXT NOT NULL,
	geaendert_am TEXT NOT NULL,
	PRIMARY KEY (person_id, packung_id)
) STRICT;

CREATE TABLE steckbrief (
	person_id INTEGER NOT NULL UNIQUE REFERENCES person (id),
	ueberschrift TEXT NOT NULL,
	text TEXT NOT NULL,
	zahl_der_bohnen INTEGER NOT NULL,
	geschrieben_am TEXT NOT NULL
) STRICT;

INSERT INTO person (name, kuerzel) VALUES ('Giang', 'G'), ('Helena', 'H');
