CREATE TABLE bohne_neu (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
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

INSERT INTO bohne_neu SELECT * FROM bohne;
DROP TABLE bohne;
ALTER TABLE bohne_neu RENAME TO bohne;

CREATE TABLE packung_neu (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	bohne_id INTEGER NOT NULL REFERENCES bohne (id),
	angelegt_am TEXT NOT NULL,
	roestdatum TEXT,
	geoeffnet_am TEXT,
	leer_am TEXT,
	eingemahlen_am TEXT,
	eingemahlen_grund TEXT,
	eingemahlen_shot_id TEXT REFERENCES shot (id)
) STRICT;

INSERT INTO packung_neu SELECT * FROM packung;
DROP TABLE packung;
ALTER TABLE packung_neu RENAME TO packung;

CREATE UNIQUE INDEX packung_offen ON packung (bohne_id)
WHERE geoeffnet_am IS NOT NULL AND leer_am IS NULL;

CREATE TABLE rezeptversion_neu (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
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

INSERT INTO rezeptversion_neu SELECT * FROM rezeptversion;
DROP TABLE rezeptversion;
ALTER TABLE rezeptversion_neu RENAME TO rezeptversion;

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

CREATE TABLE bestellung_neu (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	person_id INTEGER NOT NULL REFERENCES person (id),
	rezeptversion_id INTEGER NOT NULL REFERENCES rezeptversion (id),
	packung_id INTEGER NOT NULL REFERENCES packung (id),
	angetippt_am TEXT NOT NULL,
	zustand TEXT NOT NULL
) STRICT;

INSERT INTO bestellung_neu SELECT * FROM bestellung;
DROP TABLE bestellung;
ALTER TABLE bestellung_neu RENAME TO bestellung;

CREATE UNIQUE INDEX bestellung_aktiv ON bestellung (zustand)
WHERE zustand = 'aktiv';

CREATE TABLE mahlgrad_aenderung_neu (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	packung_id INTEGER NOT NULL REFERENCES packung (id),
	von REAL,
	auf REAL NOT NULL,
	person_id INTEGER REFERENCES person (id),
	quelle TEXT NOT NULL,
	grund TEXT NOT NULL,
	shot_id TEXT REFERENCES shot (id),
	geaendert_am TEXT NOT NULL
) STRICT;

INSERT INTO mahlgrad_aenderung_neu SELECT * FROM mahlgrad_aenderung;
DROP TABLE mahlgrad_aenderung;
ALTER TABLE mahlgrad_aenderung_neu RENAME TO mahlgrad_aenderung;

CREATE TABLE mahlgrad_vorschlag_neu (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	packung_id INTEGER NOT NULL REFERENCES packung (id),
	striche REAL NOT NULL,
	herkunft TEXT NOT NULL,
	begruendung TEXT NOT NULL,
	shot_id TEXT REFERENCES shot (id),
	zustand TEXT NOT NULL,
	angelegt_am TEXT NOT NULL
) STRICT;

INSERT INTO mahlgrad_vorschlag_neu SELECT * FROM mahlgrad_vorschlag;
DROP TABLE mahlgrad_vorschlag;
ALTER TABLE mahlgrad_vorschlag_neu RENAME TO mahlgrad_vorschlag;

CREATE UNIQUE INDEX mahlgrad_vorschlag_offen ON mahlgrad_vorschlag (packung_id)
WHERE zustand = 'offen';

CREATE TABLE fellow_profil_neu (
	person_id INTEGER NOT NULL REFERENCES person (id),
	getraenk TEXT NOT NULL,
	fellow_id TEXT NOT NULL UNIQUE,
	rezeptversion_id INTEGER REFERENCES rezeptversion (id) ON DELETE SET NULL,
	angetippt_am TEXT NOT NULL,
	PRIMARY KEY (person_id, getraenk)
) STRICT;

INSERT INTO fellow_profil_neu SELECT * FROM fellow_profil;
DROP TABLE fellow_profil;
ALTER TABLE fellow_profil_neu RENAME TO fellow_profil;
