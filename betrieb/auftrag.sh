#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C
exec </dev/null
cd "$(dirname "${BASH_SOURCE[0]}")/.."

MAIN=refs/remotes/origin/main
auftrag=${SSH_ORIGINAL_COMMAND:-}
kopie='[a-z][a-z0-9-]*-[0-9]{4}-[0-9]{2}-[0-9]{2}T([0-9]{2}-){3}[0-9]{3}Z\.sqlite'

enden() {
	printf '%s\n' "$*" >&2
	exit 1
}

auf_main() {
	[[ $(git cat-file -t "$1" 2>/dev/null) == commit ]] &&
		git merge-base --is-ancestor "$1" "$MAIN"
}

deployen() {
	local skripte ergebnis=0
	git -c gc.auto=0 -c maintenance.auto=false fetch --quiet --no-tags origin "+refs/heads/main:$MAIN" ||
		enden 'main lässt sich nicht holen, deshalb startet kein Deploy.'
	auf_main "$1" || enden "Den Commit $1 gibt es auf main nicht."
	git cat-file -e "$1:betrieb/auftrag.sh" 2>/dev/null ||
		enden "$1 ist zu alt zum Deployen, betrieb/auftrag.sh gab es da noch nicht."
	skripte=$(mktemp -d)
	git archive "$1" betrieb | tar -x -C "$skripte" &&
		"$skripte/betrieb/deploy.sh" "$1" || ergebnis=$?
	rm -r "$skripte"
	exit "$ergebnis"
}

if [[ $auftrag =~ ^deploy\ ([0-9a-f]{40})$ ]]; then
	deployen "${BASH_REMATCH[1]}"
elif [[ $auftrag == zurueckspielen ]]; then
	exec betrieb/zurueckspielen.sh
elif [[ $auftrag =~ ^zurueckspielen\ ($kopie)$ ]]; then
	exec betrieb/zurueckspielen.sh "${BASH_REMATCH[1]}"
else
	enden 'Angenommen wird nur „deploy <Commit mit 40 Zeichen>“ und „zurueckspielen [<Name der Kopie>]“.'
fi
