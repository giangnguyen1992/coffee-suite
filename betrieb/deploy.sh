#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/server.sh"

[[ $# -eq 1 && $1 =~ ^[0-9a-f]{40}$ ]] || enden 'Aufruf: deploy.sh <Commit mit 40 Zeichen>'
umgebung_pruefen
neu=$1
alt=$(laufender_commit)
kopie=
gestartet=

holen() {
	git -c gc.auto=0 -c maintenance.auto=false fetch --quiet origin &&
		git cat-file -e "$neu:betrieb/compose.yaml" &&
		${BOHNZO_LADEN:-docker pull --quiet} "$IMAGE:$neu"
}

tauschen() {
	sagen 'Halte die App an und sichere die Datenbank.' &&
		anhalten "${alt:-$neu}" &&
		git checkout --quiet --detach "$neu" &&
		kopie=$(kopien "$neu" anlegen vor-deploy) &&
		sagen "Starte ${neu:0:7}, die Kopie davor: ${kopie:-keine}." &&
		gestartet=ja &&
		starten "$neu"
}

zurueckkehren() {
	if [[ $gestartet ]]; then
		log_ablegen "$neu"
		anhalten "$neu" || true
	fi
	[[ $alt ]] || enden 'Der erste Deploy ist gescheitert, es gibt nichts zum Zurückkehren. Jetzt läuft nichts.'

	sagen "Kehre zu ${alt:0:7} zurück."
	git checkout --quiet --detach "$alt" &&
		if [[ $gestartet && $kopie ]]; then kopien "$alt" einspielen "$kopie"; fi &&
		starten "$alt" ||
		ohne_version_enden 'Auch die Rückkehr ist gescheitert.' "$kopie"
	enden "Der Deploy von ${neu:0:7} ist gescheitert. ${alt:0:7} läuft wieder, mit den Daten von vorher."
}

deployen() {
	sagen "Hole ${neu:0:7}."
	holen || enden "${neu:0:7} lässt sich nicht holen. Nichts geändert."
	tauschen || zurueckkehren
	git update-ref "$LAEUFT" "$neu"
	if [[ $alt && $alt != "$neu" ]]; then
		docker image rm "$IMAGE:$alt" >/dev/null || sagen "Das alte Image ${alt:0:7} bleibt liegen."
	fi
	sagen "${neu:0:7} läuft."
}

if [[ ${BOHNZO_ABGELOEST:-} ]]; then deployen; else allein_zu_ende_fuehren "$@"; fi
exit
