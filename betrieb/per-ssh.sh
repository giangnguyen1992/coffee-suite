#!/usr/bin/env bash
set -euo pipefail

for name in VPS_HOST VPS_USER VPS_SSH_KEY VPS_HOST_KEY; do
	if [[ ! ${!name:-} ]]; then
		printf 'Das Secret %s fehlt.\n' "$name" >&2
		exit 1
	fi
done

ordner=$(mktemp -d)
trap 'rm -r "$ordner"' EXIT
umask 077
printf '%s\n' "$VPS_SSH_KEY" >"$ordner/schluessel"
printf '%s\n' "$VPS_HOST_KEY" >"$ordner/known_hosts"

ssh -i "$ordner/schluessel" \
	-o IdentitiesOnly=yes \
	-o BatchMode=yes \
	-o StrictHostKeyChecking=yes \
	-o UserKnownHostsFile="$ordner/known_hosts" \
	-o ServerAliveInterval=15 \
	-- "$VPS_USER@$VPS_HOST" "$@"
