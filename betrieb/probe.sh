#!/usr/bin/env bash
set -euo pipefail

NAME=${1:-bohnzo-probe}
BAU=$NAME-bau
NACHBAR=$NAME-nachbar
FAELLE=(image grenzen reihe migration absturz stumm erster kopien stand abbruch haertung)

cd "$(git rev-parse --show-toplevel)"
QUELLE=$PWD
ORDNER=$(mktemp -d)
ORIGIN=$ORDNER/origin
ADRESSE=https://bohnzo.giangnguyen.de
PASSWORT='Erfunden$er Kaffee #7'

verstoss() {
	printf 'VERSTOSS: %s\n' "$*" >&2
	exit 1
}

gleich() {
	[[ $2 == "$3" ]] || verstoss "$1 ist „$2“ statt „$3“"
}

eigene_container() {
	local fall
	docker ps --all --quiet --filter "label=bohnzo.probe=$NAME"
	for fall in "${FAELLE[@]}"; do
		docker ps --all --quiet --filter "label=com.docker.compose.project=$NAME-$fall"
	done
}

eigene_volumes() {
	docker volume ls --format '{{.Name}}' | grep --fixed-strings --line-regexp "$(printf "$NAME-%s_daten\n" "${FAELLE[@]}")" || true
}

eigene_netze() {
	docker network ls --format '{{.Name}}' | grep --fixed-strings --line-regexp -- "$NAME" || true
}

eigene_images() {
	local repo
	for repo in "$BAU" "${FAELLE[@]/#/$NAME-}"; do
		docker image ls --format '{{.Repository}}:{{.Tag}}' --filter "reference=$repo"
	done
}

eigenes() {
	eigene_container
	eigene_volumes
	eigene_netze
	eigene_images
}

aufraeumen() {
	eigene_container | xargs --no-run-if-empty docker rm --force >/dev/null || true
	eigene_volumes | xargs --no-run-if-empty docker volume rm >/dev/null || true
	eigene_images | xargs --no-run-if-empty docker image rm --force >/dev/null || true
	eigene_netze | xargs --no-run-if-empty docker network rm >/dev/null || true
}

nachbar_anlegen() {
	docker build --quiet --tag "$NACHBAR" - <<<$'FROM scratch\nLABEL bohnzo.nachbar=ja' >/dev/null
	docker volume create "$NACHBAR" >/dev/null
	docker network create "$NACHBAR" >/dev/null
	docker create --name "$NACHBAR" "$NACHBAR" nichts >/dev/null
}

nachbar_entfernen() {
	docker rm "$NACHBAR" &>/dev/null || true
	docker network rm "$NACHBAR" &>/dev/null || true
	docker volume rm "$NACHBAR" &>/dev/null || true
	docker image rm "$NACHBAR" &>/dev/null || true
}

andere_proben() {
	docker network ls --filter label=bohnzo.probe --format '{{.Label "bohnzo.probe"}}' |
		grep --invert-match --fixed-strings --line-regexp -- "$NAME" || true
}

alles_in_docker() {
	{
		docker ps --all --format '{{if not (.Label "bohnzo.probe")}}Container {{.Names}}{{end}}'
		docker volume ls --format 'Volume {{.Name}}'
		docker network ls --format 'Netz {{.Name}}'
		docker image ls --format 'Image {{if eq .Tag "<none>"}}{{.ID}}{{else}}{{.Repository}}:{{.Tag}}{{end}}'
	} | sort --unique
}

fremdes() {
	local proben liste probe
	proben=$(andere_proben)
	liste=$(alles_in_docker)
	proben+=$'\n'$(andere_proben)
	for probe in $proben; do
		liste=$(grep --invert-match --extended-regexp "^[A-Za-z]+ $probe([-:]|\$)" <<<"$liste" || true)
	done
	printf '%s\n' "$liste" "Container $NACHBAR" "Volume $NACHBAR" "Netz $NACHBAR" "Image $NACHBAR:latest" | sort --unique
}

variante() {
	local ordner=$ORDNER/bau-$1 naechste
	git -C "$ORIGIN" worktree add --quiet -b "probe-$1" "$ordner" "$GRUND"
	naechste=$(find "$ordner/src/lib/server/datenbank/migrationen" -name '*.sql' | wc -l)
	naechste=$ordner/src/lib/server/datenbank/migrationen/$(printf '%04d' $((naechste + 1)))-probe.sql
	case $1 in
		mehr) echo 'CREATE TABLE probe (id INTEGER);' >"$naechste" ;;
		migration) echo 'UPDATE person SET figur = NULL; KAPUTT;' >"$naechste" ;;
		absturz) echo 'CMD ["node", "-e", "console.error(\"Kaffeefleck im App-Log\"); process.exit(1)"]' >>"$ordner/Dockerfile" ;;
		stumm)
			echo 'UPDATE person SET figur = NULL;' >"$naechste"
			echo 'export const GET = () => new Response(null, { status: 503 });' >"$ordner/src/routes/healthz/+server.ts"
			;;
		ohne-image | neben) touch "$ordner/$1" ;;
	esac
	git -C "$ordner" add --all
	git -C "$ordner" -c user.name=Probe -c user.email=probe@example.invalid commit --quiet --message "$1"
	git -C "$ordner" rev-parse HEAD
}

varianten_auf_main() {
	local haupt
	haupt=$(git -C "$ORIGIN" -c user.name=Probe -c user.email=probe@example.invalid commit-tree -m Varianten \
		-p "$GRUND" -p "$MEHR" -p "$MIGRATION" -p "$ABSTURZ" -p "$STUMM" -p "$OHNE_IMAGE" "$GRUND^{tree}")
	git -C "$ORIGIN" update-ref refs/heads/main "$haupt"
}

bauen() {
	docker build --quiet --build-arg COMMIT="$1" --tag "$BAU:$1" "$2" >/dev/null
}

umgebung() {
	cat <<-ENDE
		HAUSHALTSPASSWORT=$PASSWORT
		COOKIE_SCHLUESSEL=ein-erfundener-Schluessel-nur-fuer-die-Probe
		MCP_SCHLUESSEL=ein-erfundener-MCP-Schluessel-nur-fuer-die-Probe
	ENDE
}

server_aufsetzen() {
	export BOHNZO_NAME=$NAME-$1 BOHNZO_IMAGE=$NAME-$1 BOHNZO_NETZ=$NAME
	export BOHNZO_LADEN='docker image inspect --format {{.Id}}'
	APP=$BOHNZO_NAME-app
	VOLUME=${BOHNZO_NAME}_daten
	git clone --quiet "$ORIGIN" "$ORDNER/$1"
	cd "$ORDNER/$1"
	umgebung >betrieb/.env
	shift
	for commit in "$@"; do docker tag "$BAU:$commit" "$BOHNZO_IMAGE:$commit"; done
}

auftrag() {
	SSH_ORIGINAL_COMMAND=$1 betrieb/auftrag.sh
}

deploy() {
	auftrag "deploy $1"
}

zurueckspielen() {
	auftrag "zurueckspielen${1:+ $1}"
}

scheitert() {
	local grund=$1 ausgabe
	shift
	if ausgabe=$("$@" 2>&1); then verstoss "„$*“ meldet Erfolg: $ausgabe"; fi
	[[ $ausgabe == *"$grund"* ]] || verstoss "„$*“ scheitert ohne „$grund“: $ausgabe"
	printf '%s\n' "$ausgabe"
}

log_abgelegt() {
	local ausgabe=$1 zeile=$2 datei=$PWD/.git/bohnzo-app.log
	[[ $ausgabe == *"less $datei"* ]] || verstoss "Die Ausgabe nennt den Weg zum App-Log nicht: $ausgabe"
	gleich 'Die Rechte des App-Logs' "$(stat --format %a "$datei")" 600
	grep --quiet --fixed-strings -- "$zeile" "$datei" || verstoss "Im App-Log fehlt „$zeile“: $(cat "$datei")"
	gleich 'Was die Ausgabe aus dem App-Log verrät' \
		"$(grep --fixed-strings --file <(grep --extended-regexp '.{8}' "$datei") <<<"$ausgabe" || true)" ''
}

in_app() {
	docker exec --interactive "$APP" node --input-type=module --eval "
		import Database from 'better-sqlite3';
		const db = new Database(process.env.DATENBANK_PFAD);
		$1"
}

figur_waehlen() {
	in_app "db.prepare(\"UPDATE person SET figur = ? WHERE kuerzel = 'G'\").run('$1')"
}

daten() {
	in_app "const tabellen = db.prepare(\"SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name\").pluck().all();
		console.log(JSON.stringify([
			db.pragma('user_version', { simple: true }),
			tabellen.map((tabelle) => [tabelle, db.prepare('SELECT * FROM ' + tabelle).all()])
		]))"
}

figur() {
	in_app "console.log(db.prepare(\"SELECT figur FROM person WHERE kuerzel = 'G'\").pluck().get())"
}

im_volume() {
	docker run --rm --label "bohnzo.probe=$NAME" --user root --volume "$VOLUME:/app/daten" --entrypoint sh "$BAU:$GRUND" -c "cd /app/daten && $1"
}

adresse() {
	docker inspect --format 'http://{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}:3000' "$APP"
}

start() {
	docker inspect --format '{{.Id}} {{.State.StartedAt}} {{.State.Running}}' "$APP"
}

status() {
	curl --silent --output /dev/null --write-out '%{http_code}' --max-time 20 "$@" || true
}

laeuft() {
	gleich '/healthz' "$(status "$(adresse)/healthz")" 200
	gleich 'Die laufende Version' "$(curl --silent "$(adresse)/_app/version.json")" "{\"version\":\"$1\"}"
	gleich 'Der gemerkte Commit' "$(git rev-parse refs/bohnzo/laeuft)" "$1"
	gleich 'Der Commit im Repo' "$(git rev-parse HEAD)" "$1"
}

keks_holen() {
	curl --silent --dump-header - --output /dev/null --header "Origin: $ADRESSE" --header 'Accept: text/html' \
		--data-urlencode "passwort=$PASSWORT" "$1/passwort" | sed -n 's/^set-cookie: \([^;]*\).*/\1/ip'
}

unsinn_schicken() {
	head --bytes "$1" /dev/zero | tr '\0' x |
		curl --silent --max-time 20 --header "Origin: $ADRESSE" --header "Cookie: $2" \
			--header 'Content-Type: application/json' --data-binary @- "$3" || true
}

kopien_von() {
	im_volume "ls kopien/bohnzo.sqlite 2>/dev/null | grep '^$1-' | sort" || true
}

app_starten() {
	docker run --detach --label "bohnzo.probe=$NAME" --name "$APP" --network "$NAME" --volume "$VOLUME:/app/daten" \
		--env-file <(umgebung) --env ORIGIN="$ADRESSE" "${@:2}" "$BAU:$1" >/dev/null
}

gesund_abwarten() {
	for _ in {1..300}; do
		[[ $(docker inspect --format '{{.State.Health.Status}}' "$APP") != healthy ]] || return 0
		sleep 0.1
	done
	docker logs "$APP"
	verstoss 'Der Container wird nicht gesund'
}

fall_image() {
	local url keks treffer
	APP=$NAME-image-app VOLUME=$NAME-image_daten
	app_starten "$GRUND"
	gesund_abwarten
	url=$(adresse)
	gleich '/healthz' "$(status "$url/healthz")" 200
	gleich 'version.json' "$(curl --silent "$url/_app/version.json")" "{\"version\":\"$GRUND\"}"
	treffer=$(im_volume "find / -xdev \( -name node_modules -o -path /proc -o -path /sys \) -prune -o \( -name .env -o -name .git \) -print")
	gleich 'Was an .env und .git im Image liegt' "$treffer" ''
	treffer=$(im_volume 'grep -ril testpult / --exclude-dir=node_modules --exclude-dir=proc --exclude-dir=sys || true')
	gleich 'Was im Image das Testpult nennt' "$treffer" ''
	gleich 'Der Nutzer' "$(docker exec "$APP" id --user --name)" node
	keks=$(keks_holen "$url")
	gleich 'Der Start, freigeschaltet' "$(status --header "Cookie: $keks" "$url/")" 200
	gleich 'Das Regal, freigeschaltet' "$(status --header "Cookie: $keks" "$url/bohnen")" 200
	gleich '/testpult, freigeschaltet' "$(status --header "Cookie: $keks" "$url/testpult")" 404
	echo 'AK15 Das Image startet, /healthz antwortet, nichts vom Testpult, keine .env, kein .git'
}

fall_grenzen() {
	local url keks remote antwort code beginn dauer ausgabe
	APP=$NAME-grenzen-app VOLUME=$NAME-grenzen_daten
	app_starten "$GRUND" --env FELLOW_HOST=http://localhost:1
	code=$(timeout 30 docker wait "$APP") || verstoss 'Mit FELLOW_HOST läuft der Container weiter'
	[[ $code != 0 ]] || verstoss 'Mit FELLOW_HOST endet der Container ohne Fehler'
	ausgabe=$(docker logs "$APP" 2>&1)
	grep --quiet 'FELLOW_HOST.*BOHNZO_ORT' <<<"$ausgabe" || verstoss "Der Fehler nennt nicht beide Namen: $ausgabe"
	gleich 'Was mit FELLOW_HOST im Volume liegt' "$(im_volume 'ls -A')" ''
	docker rm "$APP" >/dev/null

	app_starten "$GRUND"
	gesund_abwarten
	url=$(adresse)
	gleich 'Die Antwort auf 5 KB ohne Freischaltung' "$(status --header "Origin: $ADRESSE" --header 'Accept: text/html' \
		--data "passwort=$(printf '%05000d' 0)" "$url/passwort")" 413
	keks=$(keks_holen "$url")
	remote=$url/_app/remote/$(docker exec "$APP" grep -rhoE --include='*.js' '[a-z0-9]+/figurWaehlen' build/client | sort --unique)
	gleich 'Die Antwort auf 19 MB' "$(unsinn_schicken 19MB "$keks" "$remote")" "$(unsinn_schicken 10 "$keks" "$remote")"
	antwort=$(unsinn_schicken 22MB "$keks" "$remote")
	[[ $antwort == *'"status":413'* ]] || verstoss "Die Antwort auf 22 MB nennt keine 413: $antwort"

	url=${url#http://}
	exec 5<>"/dev/tcp/${url%:*}/3000"
	printf 'POST /passwort HTTP/1.1\r\nHost: probe\r\nOrigin: %s\r\nContent-Type: application/x-www-form-urlencoded\r\nContent-Length: 1000\r\n\r\npasswort=' "$ADRESSE" >&5
	sleep 1
	beginn=$(date +%s%3N)
	docker stop "$APP" >/dev/null
	dauer=$(($(date +%s%3N) - beginn))
	((dauer >= 3000)) || verstoss "Die offene Anfrage hielt den Container nicht auf, er endete nach $dauer ms"
	((dauer <= 8000)) || verstoss "Mit offener Anfrage endet der Container erst nach $dauer ms"
	[[ $(docker inspect --format '{{.State.ExitCode}}' "$APP") != 137 ]] || verstoss 'Docker musste hart abbrechen'
	echo "AK16 FELLOW_HOST verhindert den Start, 5 KB ohne Freischaltung gehen nicht, 19 MB mit ihr gehen, 22 MB nicht, Ende nach $dauer ms"
}

fall_reihe() {
	local vorher ausgabe
	server_aufsetzen reihe "$GRUND" "$MEHR" "$NEBEN"
	deploy "$GRUND"
	laeuft "$GRUND"
	gleich 'Das Passwort aus der .env' "$(docker exec "$APP" printenv HAUSHALTSPASSWORT)" "$PASSWORT"
	figur_waehlen keks

	ausgabe=$(deploy "$MEHR" 2>&1) || verstoss "Der zweite Deploy scheitert: $ausgabe"
	gleich 'Die erste Zeile des zweiten Deploys' "${ausgabe%%$'\n'*}" "Hole ${MEHR:0:7}."
	[[ $ausgabe != *"Hole ${GRUND:0:7}"* ]] || verstoss "Der zweite Deploy zeigt das Log des ersten: $ausgabe"
	gleich 'Die letzte Zeile des zweiten Deploys' "${ausgabe##*$'\n'}" "${MEHR:0:7} läuft."
	laeuft "$MEHR"
	gleich 'Die Figur nach dem Deploy' "$(figur)" keks
	docker image inspect "$BOHNZO_IMAGE:$GRUND" &>/dev/null && verstoss 'Das alte Image liegt noch da'

	vorher=$(start)
	scheitert "${OHNE_IMAGE:0:7} lässt sich nicht holen" deploy "$OHNE_IMAGE"
	gleich 'Die App nach einem Image, das fehlt' "$(start)" "$vorher"
	laeuft "$MEHR"
	scheitert "Den Commit $NEBEN gibt es auf main nicht" deploy "$NEBEN"
	gleich 'Die App nach einem Commit neben main' "$(start)" "$vorher"
	laeuft "$MEHR"

	im_volume 'chown -R root kopien'
	vorher=$(daten)
	scheitert "Kehre zu ${MEHR:0:7} zurück" deploy "$MEHR"
	laeuft "$MEHR"
	gleich 'Die Daten nach einer misslungenen Kopie' "$(daten)" "$vorher"
	im_volume 'chown -R node kopien'

	vorher=$(start)
	deploy "$MEHR"
	laeuft "$MEHR"
	[[ $(start) != "$vorher" ]] || verstoss 'Derselbe Commit startet die App nicht neu'
	docker image inspect "$BOHNZO_IMAGE:$MEHR" >/dev/null || verstoss 'Das Image des laufenden Commits fehlt'
	echo 'AK17 Deploy mit Migration, ohne Image, neben main, mit misslungener Kopie und noch einmal derselbe'
}

rueckkehr() {
	local vorher ausgabe
	server_aufsetzen "$1" "$GRUND" "$2"
	deploy "$GRUND"
	figur_waehlen keks
	vorher=$(daten)
	ausgabe=$(scheitert "Kehre zu ${GRUND:0:7} zurück" deploy "$2")
	log_abgelegt "$ausgabe" "$3"
	laeuft "$GRUND"
	gleich 'Die Daten nach der Rückkehr' "$(daten)" "$vorher"
	echo "AK17 $4"
}

fall_migration() {
	rueckkehr migration "$MIGRATION" KAPUTT 'Bricht eine Migration ab, läuft die alte Version mit den Daten von vorher'
}

fall_absturz() {
	rueckkehr absturz "$ABSTURZ" 'Kaffeefleck im App-Log' 'Startet die App nicht, läuft die alte Version mit den Daten von vorher'
}

fall_stumm() {
	rueckkehr stumm "$STUMM" 'Listening on' 'Antwortet /healthz nie, läuft die alte Version, auch nach Schreiben in die Datenbank'
}

fall_erster() {
	local ausgabe
	server_aufsetzen erster "$ABSTURZ"
	ausgabe=$(scheitert 'Jetzt läuft nichts' deploy "$ABSTURZ")
	log_abgelegt "$ausgabe" 'Kaffeefleck im App-Log'
	gleich 'Ob nach dem ersten Deploy etwas läuft' "$(docker inspect --format '{{.State.Running}}' "$APP")" false
	echo 'AK17 Scheitert der erste Deploy, läuft danach nichts'
}

fall_kopien() {
	local vorher liste keks bohne
	server_aufsetzen kopien "$GRUND"
	deploy "$GRUND"
	figur_waehlen keks
	deploy "$GRUND"
	figur_waehlen bohne
	keks=$(kopien_von vor-deploy)

	vorher="$(start) $(im_volume 'find . -type f | sort')"
	liste=$(zurueckspielen)
	grep --quiet "^$keks .*vor-deploy" <<<"$liste" || verstoss "Die Liste nennt $keks nicht: $liste"
	gleich 'Die App nach der Liste' "$(start) $(im_volume 'find . -type f | sort')" "$vorher"
	scheitert 'steht nicht in der Liste' zurueckspielen vor-deploy-2020-01-01T00-00-00-000Z.sqlite
	gleich 'Die App nach einem unbekannten Namen' "$(start) $(im_volume 'find . -type f | sort')" "$vorher"

	zurueckspielen "$keks"
	laeuft "$GRUND"
	gleich 'Die Figur aus der Kopie' "$(figur)" keks
	bohne=$(kopien_von vor-zurueckspielen)
	zurueckspielen "$bohne"
	gleich 'Die Figur von davor' "$(figur)" bohne

	docker stop "$APP" >/dev/null
	im_volume 'rm -f bohnzo.sqlite-* && echo Kaffeefleck > bohnzo.sqlite'
	zurueckspielen "$keks"
	gleich 'Die Figur nach einer beschädigten Datenbank' "$(figur)" keks
	gleich 'Die beschädigte Datei' "$(im_volume 'cat kopien/bohnzo.sqlite/beschaedigt-*.sqlite')" Kaffeefleck

	docker stop "$APP" >/dev/null
	im_volume 'rm bohnzo.sqlite*'
	zurueckspielen "$bohne"
	gleich 'Die Figur nach einer fehlenden Datenbank' "$(figur)" bohne
	laeuft "$GRUND"
	echo 'AK18 Liste, Einspielen, zurück zum Stand davor, beschädigte und fehlende Datenbank'
}

fall_stand() {
	local vorher ausgabe fremd=naechtlich-2026-01-01T02-00-00-000Z.sqlite
	server_aufsetzen stand "$GRUND"
	deploy "$GRUND"
	figur_waehlen keks
	in_app "await db.backup('/app/daten/fremd'); new Database('/app/daten/fremd').pragma('user_version = 999')"
	im_volume "mkdir -p kopien/bohnzo.sqlite && mv fremd kopien/bohnzo.sqlite/$fremd && rm -f fremd-* && chown -R node kopien"
	vorher=$(daten)
	ausgabe=$(scheitert 'Der Stand von eben läuft wieder' zurueckspielen "$fremd")
	log_abgelegt "$ausgabe" 'hat Stand 999'
	laeuft "$GRUND"
	gleich 'Die Daten nach einer Kopie, die die App nicht kennt' "$(daten)" "$vorher"
	echo 'AK18 Startet die App mit der Kopie nicht, kommt der Stand davor zurück'
}

fall_abbruch() {
	local aufrufer
	server_aufsetzen abbruch "$GRUND" "$MEHR"
	deploy "$GRUND"
	export -f deploy auftrag
	setsid bash -c "deploy $MEHR" &
	aufrufer=$!
	for _ in {1..300}; do
		[[ $(docker inspect --format '{{.State.Running}}' "$APP") == true ]] || break
		sleep 0.1
	done
	scheitert 'läuft schon ein Deploy oder ein Zurückspielen. Nichts geändert' deploy "$GRUND"
	kill -KILL -- "-$aufrufer"
	gleich 'Der gemerkte Commit beim Abbruch' "$(git rev-parse refs/bohnzo/laeuft)" "$GRUND"
	for _ in {1..600}; do
		[[ $(git rev-parse refs/bohnzo/laeuft) != "$MEHR" ]] || break
		sleep 0.1
	done
	laeuft "$MEHR"
	until deploy "$MEHR"; do
		((SECONDS < 300)) || verstoss 'Die Sperre bleibt nach dem Abbruch liegen'
		sleep 1
	done
	echo 'AK19 Ein abgebrochener Aufruf läuft zu Ende, ein zweiter währenddessen lehnt ab'
}

fall_haertung() {
	server_aufsetzen haertung "$GRUND"
	deploy "$GRUND"
	gleich 'Was die App beschreiben kann' "$(docker exec "$APP" find / -xdev ! -type l -writable 2>/dev/null)" /app/daten
	gleich 'Capabilities und NoNewPrivs' \
		"$(docker exec "$APP" cat /proc/1/status | sed -nE 's/^(Cap.*|NoNewPrivs):\s*//p' | sort --unique | xargs)" '0000000000000000 1'
	gleich 'Speicher, Swap und Prozesse' "$(docker exec "$APP" cat /sys/fs/cgroup/{memory.max,memory.swap.max,pids.max} | xargs)" '1073741824 0 256'

	gleich 'Die Zeilen einer großen Sortierung' "$(in_app "
		const zahlen = 'WITH RECURSIVE zahl(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM zahl WHERE n < 300000)';
		console.log(db.prepare(zahlen + ' SELECT n, randomblob(100) AS inhalt FROM zahl ORDER BY inhalt').all().length)")" 300000

	tar -c package.json src/lib/bildgrenzen.ts src/lib/server/bohnenkatalog/bildVorbereiten.ts |
		docker exec --interactive "$APP" tar -x -C /app/daten
	gleich 'Ein gedrehtes Foto mit 50 Megapixeln' "$(in_app "
		import sharp from 'sharp';
		import { HOECHSTENS_PIXEL } from '/app/daten/src/lib/bildgrenzen.ts';
		import { bildVorbereiten } from '/app/daten/src/lib/server/bohnenkatalog/bildVorbereiten.ts';
		const quer = { width: 10000, height: HOECHSTENS_PIXEL / 10000, channels: 3, background: 'sienna' };
		const foto = await sharp({ create: quer }).withMetadata({ orientation: 6 }).png().toBuffer();
		const { ergebnis, bild } = await bildVorbereiten(foto);
		const { width, height } = await sharp(bild.bytes).metadata();
		console.log(ergebnis, width, height)")" 'bereit 500 1000'
	laeuft "$GRUND"
	echo 'Beschreibbar ist nur /app/daten, keine Rechte, 1 GB ohne Swap, 256 Prozesse, SQLite und sharp kommen damit aus'
}

[[ $NAME =~ ^[a-z0-9][a-z0-9-]*$ ]] || verstoss 'Der Name besteht aus a bis z, 0 bis 9 und „-“ und beginnt nicht mit „-“'
gleich "Was es vor der Probe von $NAME schon gibt" "$(eigenes)" ''
fremdes >"$ORDNER/davor"
trap 'aufraeumen || true; nachbar_entfernen' EXIT
docker network create --label "bohnzo.probe=$NAME" "$NAME" >/dev/null
nachbar_anlegen

git clone --quiet --no-local "$QUELLE" "$ORIGIN"
GRUND=$(git -C "$ORIGIN" rev-parse HEAD)
MEHR=$(variante mehr)
MIGRATION=$(variante migration)
ABSTURZ=$(variante absturz)
STUMM=$(variante stumm)
OHNE_IMAGE=$(variante ohne-image)
NEBEN=$(variante neben)
varianten_auf_main

bauen "$GRUND" "$ORIGIN"
bauten=()
for bau in "$MEHR mehr" "$MIGRATION migration" "$ABSTURZ absturz" "$STUMM stumm"; do
	bauen "${bau% *}" "$ORDNER/bau-${bau#* }" &
	bauten+=($!)
done
for bau in "${bauten[@]}"; do wait "$bau"; done
docker tag "$BAU:$GRUND" "$BAU:$NEBEN"
echo "Die Images sind nach $SECONDS s gebaut."

declare -A laufend
for fall in "${FAELLE[@]}"; do
	"fall_$fall" &>"$ORDNER/$fall.log" &
	laufend[$fall]=$!
done
gescheitert=()
for fall in "${FAELLE[@]}"; do
	if wait "${laufend[$fall]}"; then
		tail --lines 1 "$ORDNER/$fall.log"
	else
		gescheitert+=("$fall")
		echo "::group::Fall $fall ist gescheitert"
		cat "$ORDNER/$fall.log"
		echo '::endgroup::'
	fi
done
[[ ${#gescheitert[@]} -eq 0 ]] || verstoss "Gescheiterte Fälle: ${gescheitert[*]}"

aufraeumen
gleich "Was nach der Probe von $NAME liegen bleibt" "$(eigenes)" ''
gleich 'Was nach der Probe an Fremdem fehlt' "$(comm -23 "$ORDNER/davor" <(alles_in_docker))" ''
echo "AK19 Nichts Eigenes bleibt liegen, nichts Fremdes fehlt, nach $SECONDS s"
