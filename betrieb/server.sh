IMAGE=${BOHNZO_IMAGE:-ghcr.io/giangnguyen1992/bohnzo}
CONTAINER=${BOHNZO_NAME:-bohnzo}-app
LAEUFT=refs/bohnzo/laeuft
FRIST=${BOHNZO_FRIST:-60}

SKRIPT=$(realpath "$0")
REPO=$(git rev-parse --show-toplevel)
cd "$REPO"

sagen() {
	printf '%s\n' "$*"
}

enden() {
	sagen "$@" >&2
	exit 1
}

umgebung_pruefen() {
	local kaputte
	[[ -r betrieb/.env ]] || enden 'betrieb/.env fehlt oder ist nicht lesbar. Nichts geändert.'
	kaputte=$(LC_ALL=C awk '!/^([A-Za-z_][A-Za-z0-9_]*=|$)/ { print NR }' betrieb/.env)
	[[ ! $kaputte ]] ||
		enden "In betrieb/.env haben diese Zeilen nicht die Form NAME=Wert: ${kaputte//$'\n'/, }. Nichts geändert."
}

laufender_commit() {
	git rev-parse --quiet --verify "$LAEUFT" || true
}

compose() {
	local commit=$1
	shift
	COMPOSE_DISABLE_ENV_FILE=1 BOHNZO_COMMIT=$commit \
		docker compose --file "$REPO/betrieb/compose.yaml" --progress quiet "$@"
}

kopien() {
	local commit=$1
	shift
	compose "$commit" run --rm --no-deps -T app node betrieb/kopien.ts "$@"
}

starten() {
	local hochgefahren= zustand
	compose "$1" up --detach --wait --wait-timeout "$FRIST" && hochgefahren=ja
	zustand=$(docker inspect --format '{{.State.Status}}, {{.State.Health.Status}}' "$CONTAINER") ||
		zustand='nicht zu finden'
	[[ ! $hochgefahren || $zustand != 'running, healthy' ]] || return 0
	sagen "Der Start ist gescheitert. Zustand des Containers $CONTAINER: $zustand."
	return 1
}

anhalten() {
	compose "$1" stop
}

log_ablegen() {
	local datei
	if datei=$(git rev-parse --absolute-git-dir)/bohnzo-app.log && rm -f "$datei" &&
		(umask 077 && compose "$1" logs --no-log-prefix app &>"$datei"); then
		sagen "Das Log der App liegt auf dem Server: less $datei"
	else
		sagen 'Das Log der App ließ sich nicht ablegen.'
	fi
}

ohne_version_enden() {
	enden "$1" "Gerade läuft keine Version." "${2:+Die richtige Kopie ist $2.}"
}

allein_zu_ende_fuehren() {
	local git_ordner log auftrag
	git_ordner=$(git rev-parse --absolute-git-dir)
	log=$git_ordner/bohnzo.log
	exec 9>>"$git_ordner/bohnzo.sperre"
	flock --nonblock 9 || enden 'Auf dem Server läuft schon ein Deploy oder ein Zurückspielen. Nichts geändert.'
	: >"$log"
	BOHNZO_ABGELOEST=ja setsid --wait "$BASH" "$SKRIPT" "$@" </dev/null >"$log" 2>&1 &
	auftrag=$!
	exec 9>&-
	tail --lines +1 --follow --sleep-interval 0.2 --pid "$auftrag" "$log" || true
	wait "$auftrag"
}
