#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/server.sh"

[[ $# -le 1 ]] || enden 'Aufruf: zurueckspielen.sh [<Name der Kopie>]'
gewaehlt=${1:-}
version=$(laufender_commit)
sicherung=
eingespielt=
[[ $version ]] || enden 'Hier wurde noch nichts deployt, also gibt es keine Kopien.'
umgebung_pruefen

tauschen() {
	sagen 'Halte die App an und sichere den jetzigen Stand.' &&
		anhalten "$version" &&
		sicherung=$(kopien "$version" anlegen vor-zurueckspielen "$gewaehlt") &&
		sagen "Spiele $gewaehlt ein, der Stand davor: ${sicherung:-keine Kopie}." &&
		kopien "$version" einspielen "$gewaehlt" &&
		eingespielt=ja &&
		starten "$version"
}

zurueckkehren() {
	if [[ $eingespielt ]]; then
		log_ablegen "$version"
		anhalten "$version" || true
		[[ $sicherung ]] || ohne_version_enden "Die App startet mit $gewaehlt nicht, und davor gab es keine lesbare Datenbank."
		kopien "$version" einspielen "$sicherung" ||
			ohne_version_enden 'Auch die Rückkehr ist gescheitert.' "$sicherung"
	fi
	starten "$version" || ohne_version_enden 'Auch die Rückkehr ist gescheitert.' "$sicherung"
	enden "$gewaehlt ließ sich nicht einspielen. Der Stand von eben läuft wieder."
}

zurueckspielen() {
	local namen
	namen=$(kopien "$version" auflisten | awk '{ print $1 }')
	grep --quiet --fixed-strings --line-regexp -- "$gewaehlt" <<<"$namen" ||
		enden "Die Kopie „$gewaehlt“ steht nicht in der Liste. Nichts geändert."
	tauschen || zurueckkehren
	sagen "$gewaehlt ist eingespielt, die App läuft. Der Stand davor: ${sicherung:-keine Kopie}."
}

if [[ ! $gewaehlt ]]; then
	kopien "$version" auflisten
elif [[ ! $gewaehlt =~ ^[a-zA-Z0-9-]+\.sqlite$ ]]; then
	enden 'Der Name einer Kopie besteht aus Buchstaben, Ziffern und „-“ und endet auf .sqlite.'
elif [[ ${BOHNZO_ABGELOEST:-} ]]; then
	zurueckspielen
else
	allein_zu_ende_fuehren "$@"
fi
exit
