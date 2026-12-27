ALTER TABLE shot ADD COLUMN gezogen_als TEXT;
ALTER TABLE fellow_profil ADD COLUMN titel TEXT;

UPDATE shot SET gezogen_als = rezept.getraenk
FROM rezeptversion JOIN rezept ON rezept.id = rezept_id
WHERE rezeptversion.id = shot.rezeptversion_id AND rezept.getraenk <> 'espresso';

UPDATE fellow_profil SET titel = kuerzel || ' ' || CASE getraenk
	WHEN 'flat-white' THEN 'Flat White'
	WHEN 'cappuccino' THEN 'Cappuccino'
	WHEN 'latte' THEN 'Latte'
	ELSE 'Espresso'
END
FROM person WHERE person.id = person_id;

UPDATE rezept SET getraenk = 'milchgetraenk'
WHERE id IN (
	SELECT rezept_id FROM (
		SELECT rezept.id AS rezept_id, row_number() OVER (
			PARTITION BY person_id, bohne_id
			ORDER BY zeitpunkt DESC, reihe DESC, juengste_version DESC, rezept.id
		) AS rang
		FROM rezept
		LEFT JOIN (
			SELECT rezept_id, zeitpunkt, shot.rowid AS reihe, row_number() OVER (
				PARTITION BY rezept_id ORDER BY zeitpunkt DESC, shot.rowid DESC
			) AS rang_im_rezept
			FROM shot JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
			WHERE kein_shot = 0
		) AS gezogener ON gezogener.rezept_id = rezept.id AND rang_im_rezept = 1
		LEFT JOIN (
			SELECT rezept_id, max(angelegt_am) AS juengste_version
			FROM rezeptversion
			WHERE herkunft NOT IN ('tipp-claude', 'entdecker-claude', 'entdecker')
			GROUP BY rezept_id
		) AS angelegte ON angelegte.rezept_id = rezept.id
		WHERE getraenk <> 'espresso'
	)
	WHERE rang = 1
);

CREATE TEMP TABLE weggefallene AS
SELECT rezeptversion.id
FROM rezeptversion JOIN rezept ON rezept.id = rezept_id
WHERE getraenk IN ('flat-white', 'cappuccino', 'latte');

UPDATE bestellung SET zustand = 'verfallen'
WHERE zustand IN ('aktiv', 'nachtragen') AND rezeptversion_id IN (SELECT id FROM weggefallene);

UPDATE mahlgrad_vorschlag SET zustand = 'erledigt'
WHERE zustand = 'offen' AND shot_id IN (
	SELECT shot.id FROM shot WHERE rezeptversion_id IN (SELECT id FROM weggefallene)
);

DELETE FROM fellow_profil
WHERE getraenk <> 'espresso' AND fellow_id NOT IN (
	SELECT fellow_id FROM (
		SELECT fellow_id, row_number() OVER (
			PARTITION BY profil.person_id
			ORDER BY getraenk = (
				SELECT gezogen_als
				FROM shot
				JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
				JOIN rezept ON rezept.id = rezept_id
				WHERE rezept.person_id = profil.person_id AND gezogen_als IS NOT NULL AND kein_shot = 0
				ORDER BY zeitpunkt DESC, shot.rowid DESC LIMIT 1
			) DESC, angetippt_am DESC, fellow_id
		) AS rang
		FROM fellow_profil AS profil
		WHERE getraenk <> 'espresso'
	)
	WHERE rang = 1
);

UPDATE fellow_profil SET getraenk = 'milchgetraenk' WHERE getraenk <> 'espresso';

UPDATE fellow_profil SET rezeptversion_id = NULL
WHERE rezeptversion_id IN (SELECT id FROM weggefallene);

DROP TABLE weggefallene;
