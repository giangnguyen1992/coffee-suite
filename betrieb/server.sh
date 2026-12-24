IMAGE=${BOHNZO_IMAGE:-ghcr.io/giangnguyen1992/bohnzo}
LAEUFT=refs/bohnzo/laeuft
FRIST=60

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
	compose "$1" up --detach --wait --wait-timeout "$FRIST"
}

anhalten() {
	compose "$1" stop
}

log_zeigen() {
	sagen 'Die letzten Zeilen des Logs:'
	compose "$1" logs --no-log-prefix --tail 40 app || true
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
	BOHNZO_ABGELOEST=ja setsid --wait "$BASH" "$SKRIPT" "$@" </dev/null >"$log" 2>&1 &
	auftrag=$!
	exec 9>&-
	tail --lines +1 --follow --sleep-interval 0.2 --pid "$auftrag" "$log" || true
	wait "$auftrag"
}
