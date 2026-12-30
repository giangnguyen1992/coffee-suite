# Betrieb

Bohnzo läuft als Container `bohnzo-app` auf demselben Server wie der Essensplaner, hinter dessen Caddy, unter `https://bohnzo.giangnguyen.de`. Das Repo liegt dort in `/opt/bohnzo`, das Image in GHCR als `ghcr.io/giangnguyen1992/bohnzo:<Commit>`.

| Datei | Wofür |
|---|---|
| `compose.yaml` | der Container, seine Grenzen, sein Volume und das Netz `edge` |
| `auftrag.sh` | das Einzige, was der Deploy-Schlüssel auf dem Server starten kann |
| `deploy.sh`, `zurueckspielen.sh` | was `auftrag.sh` aufruft |
| `server.sh` | was sich `deploy.sh` und `zurueckspielen.sh` teilen: Container starten und anhalten, Kopien, Sperre, Log |
| `per-ssh.sh` | bringt den Auftrag aus GitHub Actions mit den Secrets auf den Server |
| `commit-pruefen.ts` | findet den Commit für den Deploy und prüft, ob er auf `main` liegt und seine CI grün ist |
| `kopien.ts` | Kopien anlegen, auflisten und einspielen, läuft im Container |
| `probe.sh` | probiert das alles in der CI aus, ohne den Server |

`auftrag.sh` kommt aus dem Checkout auf dem Server, also aus der zuletzt gestarteten Version, `deploy.sh` aus der neuen.

**Ungeprüft** bis zum ersten Deploy: alles unter „Einmal einrichten“, der Weg über SSH, GHCR und die Rechte in GitHub Actions.

## Einmal einrichten

Du richtest an deinem privaten MacBook ein, dort liegen die Zugänge zum Server. `<server>` ist seine Adresse, `deploy` der Nutzer.

### 1. DNS

Lege für `bohnzo.giangnguyen.de` einen A-Record auf die IP des Servers an, wie für den Essensplaner. Danach nennt dieser Befehl die IP:

```sh
dig +short bohnzo.giangnguyen.de
```

### 2. Repo und `.env` auf dem Server

Das Repo ist öffentlich, der Server holt es ohne Anmeldung. Alles auf dem Server, nach `ssh deploy@<server>`:

```sh
docker version                # Server mindestens 25
docker compose version        # mindestens 2.30
sudo mkdir -p /opt/bohnzo && sudo chown deploy /opt/bohnzo
git clone https://github.com/giangnguyen1992/coffee-suite.git /opt/bohnzo
umask 077 && nano /opt/bohnzo/betrieb/.env
```

In die `.env` kommt je Zeile ein `NAME=Wert`, ohne Anführungszeichen und ohne Kommentar dahinter. Der Name besteht aus `A–Z a–z 0–9 _` und beginnt nicht mit einer Ziffer. Leere Zeilen und leere Werte sind erlaubt, Kommentarzeilen nicht. Hat eine Zeile eine andere Form, enden Deploy und Zurückspielen, bevor sie etwas ändern, und nennen nur ihre Nummer:

| Variable | Wert | |
|---|---|---|
| `HAUSHALTSPASSWORT` | ein langes Passwort, mindestens 12 Zeichen, nicht das vom Entwickeln | Pflicht |
| `COOKIE_SCHLUESSEL` | aus `openssl rand -base64 32` | Pflicht |
| `MCP_SCHLUESSEL` | noch einmal aus `openssl rand -base64 32` | Pflicht |
| `FELLOW_EMAIL`, `FELLOW_PASSWORT` | der Login bei Fellow | liest die App erst, wenn sie Fellow braucht |
| `SENTRY_DSN` | aus Punkt 9. Ohne DSN lässt du die Zeile weg. | freiwillig |

`ORIGIN` steht fest in der `compose.yaml`, alles andere im Image. `BOHNZO_COMMIT` gehört nicht in die `.env`: Beim Bauen wird er zur Version der App, beim Start wählt er das Image, und beides setzen Workflow und Skripte. Eine geänderte `.env` gilt nach dem nächsten Deploy, auch desselben Commits.

Welche Fellow die App benutzt, entscheidet der Ort:

| Ort | Fellow |
|---|---|
| `BOHNZO_ORT=server`, steht fest im Image | die echte. `FELLOW_HOST` darf nicht gesetzt sein, sonst startet die App nicht. |
| überall sonst | nur die simulierte unter `FELLOW_HOST`. Fehlt die Variable, spricht die App mit keiner Fellow. |

### 3. Schlüssel für den Deploy

Der Schlüssel, den GitHub bekommt, öffnet keine Shell. Er kann nur `auftrag.sh` starten, und das nimmt nur `deploy <Commit>` und `zurueckspielen [<Kopie>]` an. Alles auf dem MacBook:

```sh
ssh-keygen -t ed25519 -N "" -C "bohnzo-deploy" -f ~/.ssh/bohnzo_deploy
printf 'restrict,command="/opt/bohnzo/betrieb/auftrag.sh" %s\n' "$(cat ~/.ssh/bohnzo_deploy.pub)" |
  ssh deploy@<server> 'umask 077; mkdir -p ~/.ssh; cd ~/.ssh
    if [ -n "$(tail -c 1 authorized_keys 2>/dev/null)" ]; then echo >> authorized_keys; fi
    cat >> authorized_keys'
ssh deploy@<server> 'grep bohnzo-deploy ~/.ssh/authorized_keys'
```

Der letzte Befehl zeigt genau eine Zeile, und sie beginnt mit `restrict,command="/opt/bohnzo/betrieb/auftrag.sh" ssh-ed25519`. Steht der Schlüssel noch in einer zweiten Zeile, lösch sie auf dem Server.

Probiere dann aus, was der Schlüssel kann. `-F /dev/null` und `IdentitiesOnly=yes` sorgen dafür, dass kein anderer Schlüssel einspringt:

```sh
bohnzo() { ssh -F /dev/null -o IdentitiesOnly=yes -o BatchMode=yes -i ~/.ssh/bohnzo_deploy deploy@<server> "$@"; }
bohnzo
bohnzo 'cat /opt/bohnzo/betrieb/.env'
bohnzo zurueckspielen
```

| Aufruf | Antwort |
|---|---|
| ohne Auftrag | „Angenommen wird nur …“, keine Shell. Davor steht meist „PTY allocation request failed“, auch das ist richtig. |
| `cat …` | „Angenommen wird nur …“, nichts aus der `.env` |
| `zurueckspielen` | vor dem ersten Deploy „Hier wurde noch nichts deployt, also gibt es keine Kopien.“ |

### 4. Environment in GitHub

Die Secrets liegen in einem Environment, das nur `main` zulässt und vor jedem Lauf auf deine Freigabe wartet. Leg es an, bevor ein Workflow zum ersten Mal startet: Fehlt es, legt GitHub es beim Start selbst an, ohne jede Regel.

1. Im Repo: Settings → Environments → New environment, Name `server`, Configure environment.
2. „Required reviewers“ ankreuzen und dich selbst eintragen, `giangnguyen1992`.
3. „Prevent self-review“ bleibt aus. Alle Läufe starten unter deinem Konto, sonst könntest du keinen freigeben.
4. „Allow administrators to bypass configured protection rules“ abwählen, dann „Save protection rules“.
5. Unter „Deployment branches and tags“ statt „No restriction“ den Punkt „Selected branches and tags“ wählen.
6. „Add deployment branch or tag rule“, Ref type „Branch“, Name `main`, „Add rule“.

Sieh nach, bevor ein Secret hineinkommt:

```sh
gh api repos/giangnguyen1992/coffee-suite/environments/server --jq '
  "Nur bestimmte Branches: \(.deployment_branch_policy.custom_branch_policies)",
  "Admins dürfen vorbei: \(.can_admins_bypass)",
  (.protection_rules[] | select(.type == "required_reviewers") |
    "Freigabe durch: \([.reviewers[].reviewer.login] | join(", "))",
    "Eigene Läufe gesperrt: \(.prevent_self_review)")'
gh api repos/giangnguyen1992/coffee-suite/environments/server/deployment-branch-policies \
  --jq '.branch_policies[] | "\(.type) \(.name)"'
```

Es stimmt, wenn genau das dasteht:

```text
Nur bestimmte Branches: true
Admins dürfen vorbei: false
Freigabe durch: giangnguyen1992
Eigene Läufe gesperrt: false
branch main
```

### 5. Secrets in GitHub

Hol auf dem MacBook den Schlüssel des Servers in eine Datei und zeig seinen Fingerabdruck:

```sh
ssh-keyscan -t ed25519 <server> > ~/.ssh/bohnzo_host_key
ssh-keygen -lf ~/.ssh/bohnzo_host_key
```

Vergleiche ihn mit dem, den der Server selbst nennt:

```sh
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Sind beide gleich, legst du genau diese Datei ab, zusammen mit den anderen drei. Auf dem MacBook, im Repo:

```sh
gh secret set VPS_HOST --env server --body "<server>"
gh secret set VPS_USER --env server --body "deploy"
gh secret set VPS_SSH_KEY --env server < ~/.ssh/bohnzo_deploy
gh secret set VPS_HOST_KEY --env server < ~/.ssh/bohnzo_host_key
gh secret list --env server
gh secret list
```

Der vorletzte Befehl zeigt alle vier, der letzte keines davon.

### 6. Image für den Server

Der Server darf das Image laden, wenn er bei GHCR angemeldet ist. Ob er es vom Essensplaner her schon ist, zeigt auf dem Server:

```sh
grep ghcr.io ~/.docker/config.json
```

Findet das nichts, brauchst du ein klassisches Token mit dem Recht `read:packages`:

```sh
docker login ghcr.io -u giangnguyen1992
```

### 7. Caddy

Der Eintrag für `bohnzo.giangnguyen.de` muss zuerst auf `main` des Essensplaners sein, sonst holt der Server ihn nicht. Auf dem Server:

```sh
cd /opt/essensplaner && git pull --ff-only
grep -A3 bohnzo infra/base-stack/Caddyfile        # leer heißt: noch nicht auf main
cd infra/base-stack
docker compose -p base-stack up -d --force-recreate --no-deps caddy
docker compose -p base-stack logs --tail 30 caddy
```

Das Caddyfile hängt als einzelne Datei im Container, und `git pull` legt eine neue Datei an. Ein `caddy reload` läse deshalb weiter die alte, nur ein neuer Container sieht den Eintrag. Essensplaner und Mealie sind dabei ein paar Sekunden weg. Bis zum ersten Deploy antwortet Bohnzo mit 502.

### 8. Backup bei Hetzner

Schalte in der Hetzner Cloud Console beim Server unter „Backups“ die täglichen Backups ein. Sie kosten 20 % des Serverpreises und enthalten auch die `.env`.

### 9. Sentry

Lege in Sentry ein eigenes Projekt für Node.js an, mit einer E-Mail bei jedem neuen Fehler. Seine DSN kommt als `SENTRY_DSN` in die `.env` auf dem Server.

## Deployen

Nur nach Giangs Ja. Ohne `commit` nimmt der Workflow den jüngsten Commit von `main`, und nur mit grüner CI. Der Server prüft selbst noch einmal, dass der Commit auf `main` liegt. Commits, in denen es `betrieb/auftrag.sh` noch nicht gab, lassen sich nicht deployen. Wähl auch keinen von vor dem ersten Deploy: Ältere zeigen das Log der App in der Ausgabe, wenn der Start scheitert, und die Läufe bei GitHub kann jeder lesen.

Steht im Katalog schon eine Bohne mit einer Großregion als Herkunft, kann ein Commit von vor den Großregionen die Datenbank nicht mehr lesen: Start, Regal, Album und Weltkarte laden nicht, der Deploy ist trotzdem grün, denn `/healthz` merkt davon nichts. Spiel deshalb vor einem solchen Deploy die Kopie von vor dieser Bohne zurück.

Ein Commit von vor der Umstellung auf Milchgetränk und Espresso startet mit der neuen Datenbank nicht. Der Deploy wird rot, und die neue Version läuft mit allen Daten weiter. Zurück geht es nur von Hand, siehe [Zurück vor die zwei Getränke](#zurück-vor-die-zwei-getränke).

Für den Deploy, der die Umstellung bringt, gilt außerdem:

- **Davor** läuft kein Shot, kein „Kaffee von …?“ ist offen, und auf keinem Gerät wartet ein Shot auf Netz. Eine Bestellung an einem Rezept, das wegfällt, verfällt sonst.
- **Danach** auf jedem offenen Gerät „Neu laden“ tippen, denn die alte Seite kennt „Milchgetränk“ nicht.

```sh
gh workflow run deploy.yml --ref main
gh workflow run deploy.yml --ref main -f commit=<Commit>
gh run list --workflow deploy.yml --limit 1
gh run watch <ID> --exit-status
```

Ist das Image gebaut, wartet der Lauf auf Giangs Freigabe, und `gh run watch` steht so lange still. Giang öffnet die Seite des Laufs im Browser, etwa mit `gh run view <ID> --web`, klickt auf „Review deployments“, kreuzt `server` an und wählt „Approve and deploy“ oder „Reject“. Die Freigabe gibt nur er selbst, nie ein Agent, auch nicht über die API.

Ein wartender Lauf hält den nächsten auf, gleich ob Deploy oder Zurückspielen. Startet noch ein dritter, bricht GitHub den zweiten ab.

Grün heißt: Die neue Version läuft und `/healthz` antwortet. Rot heißt: Die alte läuft wieder, mit den Daten von vorher, oder der Deploy hat gar nicht erst begonnen. Was gilt, sagt die letzte Zeile der Ausgabe. Steht dort „Gerade läuft keine Version“, nennt sie auch die richtige Kopie.

Bricht die Verbindung ab, macht der Server allein weiter. Seine Ausgabe steht in `/opt/bohnzo/.git/bohnzo.log`, die laufende Version nennt `https://bohnzo.giangnguyen.de/_app/version.json`.

Startet eine Version nicht, liegt das Log der App nur auf dem Server, denn darin können Namen und Bohnen stehen. Das gilt auch beim Zurückspielen, und der nächste gescheiterte Start überschreibt es:

```sh
less /opt/bohnzo/.git/bohnzo-app.log
```

Scheitert auch die Rückkehr, bleibt ihr Container stehen. Sein Log zeigt `docker logs bohnzo-app`.

### Zurück vor die zwei Getränke

**Ungeprüft**, und den Weg geht nur Giang. „Zurückspielen“ allein hilft nicht: Es startet die laufende Version, und die stellt die Kopie sofort wieder um. Du brauchst den alten Commit und die Kopie von vor der Umstellung. Sie heißt `vor-migration-3-…` und entsteht beim ersten Start nach dem Deploy von selbst, dazu liegt eine `vor-deploy-…` daneben.

Währenddessen startet niemand einen Deploy oder ein Zurückspielen und gibt auch keinen wartenden Lauf frei. Beide sperren sich gegenseitig, der Weg von Hand nimmt diese Sperre aber nicht, und ein Lauf käme dir mitten in die Datenbank.

Auf dem Server, in einer Shell mit `bash`. Kommt bei einem Befehl ein Fehler, geh nicht zum nächsten:

```sh
cd /opt/bohnzo
alt=<Commit von vor der Umstellung, 40 Zeichen>
neu=$(git rev-parse refs/bohnzo/laeuft)
app() {
  local commit=$1; shift
  COMPOSE_DISABLE_ENV_FILE=1 BOHNZO_COMMIT=$commit docker compose --file betrieb/compose.yaml "$@"
}
kopien() { local commit=$1; shift; app "$commit" run --rm --no-deps -T app node betrieb/kopien.ts "$@"; }

docker pull "ghcr.io/giangnguyen1992/bohnzo:$alt"
kopien "$neu" auflisten
kopie=<vor-migration-3-….sqlite aus der Liste>

app "$neu" stop
kopien "$neu" anlegen vor-zurueckspielen "$kopie"      # der jetzige Stand, falls du doch zurückwillst
git checkout --quiet --detach "$alt"
kopien "$alt" einspielen "$kopie"
app "$alt" up --detach --wait --wait-timeout 60
git update-ref refs/bohnzo/laeuft "$alt"
```

Alles, was seit der Kopie gezogen wurde, fehlt dann. Auf der Maschine tragen die Profile noch die neuen Titel, bis jede Person wieder etwas angetippt hat.

## Zurückspielen

Nur nach Giangs Ja, denn alles, was seit der Kopie dazukam, verschwindet aus der App. Ohne `kopie` steht die Liste in der Zusammenfassung des Laufs, mit `kopie` wird sie eingespielt:

```sh
gh workflow run zurueckspielen.yml --ref main
gh workflow run zurueckspielen.yml --ref main -f kopie=<Name>
```

Auch dieser Lauf wartet, bis Giang ihn wie unter „Deployen“ freigibt. Das gilt auch für die Liste ohne `kopie`, denn sie braucht denselben Schlüssel.

Vor dem Einspielen legt der Workflow den jetzigen Stand als Kopie `vor-zurueckspielen` ab. Mit ihr kommst du wieder zurück.

## Profile auf der Fellow

Seit der Umstellung auf zwei Getränke braucht jede Person noch zwei Profile. Für Milch benutzt die App je Person eines der alten weiter: `G Flat White`, `G Cappuccino` oder `G Latte`, für Helena dasselbe mit `H`. Es behält seinen Titel, bis die Person ihr Milchgetränk antippt und das Übertragen klappt. Danach heißt es `G Milchgetraenk` oder `H Milchgetraenk`, ohne Umlaut, denn den kennt die Maschine nicht. Die Espresso-Profile bleiben, wie sie sind.

Die App löscht auf der Maschine nichts. Von Hand löschen kannst du erst, wenn am Display `G Milchgetraenk` und `H Milchgetraenk` beide zu sehen sind. Dann sind alle Profile übrig, die noch `Flat White`, `Cappuccino` oder `Latte` heißen. Einmal angetippt zu haben genügt nicht, denn das Übertragen kann scheitern.

## Passwortseite gesperrt

Nach fünf falschen Eingaben macht die Passwortseite 1 Minute Pause, bei jeder weiteren Sperre 2, 4, 8 und dann immer 15 Minuten. Das gilt für alle Geräte zusammen. Rät jemand ununterbrochen, kommst auch du nicht hinein. Ein Neustart auf dem Server hebt die Pause auf:

```sh
docker restart bohnzo-app
```

Schon freigeschaltete Geräte merken von der Pause nichts.

## Kopien

Sie liegen im Volume `bohnzo_daten` unter `kopien/bohnzo.sqlite/`:

| Name | Entsteht | Bleibt |
|---|---|---|
| `naechtlich-…` | jede Nacht nach 3 Uhr, nachgeholt nach einem Ausfall | 14 Tage |
| `vor-deploy-…` | bei jedem Deploy, während die App steht | die letzten fünf |
| `vor-zurueckspielen-…` | bei jedem Zurückspielen | die letzten fünf |
| `vor-migration-<Stand>-…` | vor jeder Migration | die letzten fünf, je Stand eine |
| `beschaedigt-…` | beim Zurückspielen, wenn SQLite die Datenbank nicht mehr lesen kann | bis du sie löschst |

Die Uhrzeit im Namen ist UTC, die Liste zeigt Ortszeit. Ist der Server selbst verloren, hol die jüngste nächtliche Kopie aus dem Backup von Hetzner, denn die Datenbank daneben kann mitten im Schreiben gesichert sein.

## Actions und Node-Image anheben

Beide stehen mit Commit oder Digest im Repo, damit sich hinter einem Tag nichts ändert. Neue Versionen kommen deshalb nur von Hand. Die Befehle zeigen die neueste Version, ihren Commit und den Digest des Images:

```sh
gh api repos/actions/checkout/releases/latest --jq .tag_name
gh api repos/actions/checkout/commits/<Version> --jq .sha
curl -s https://hub.docker.com/v2/repositories/library/node/tags/24-bookworm-slim | jq -r .digest
```

- **Actions:** Commit und Version ersetzen, in allen drei Dateien unter `.github/workflows/`. Für `actions/setup-node` und `voidzero-dev/setup-vp` gehen dieselben Befehle.
- **Node-Image:** den Digest an beiden Stellen im `Dockerfile` ersetzen. Der Tag davor bleibt lesbar, es gilt aber nur der Digest.
- **Playwright-Image:** in `ci.yml`, zusammen mit `@playwright/test`. Beide brauchen dieselbe Version, sonst findet Playwright seine Browser nicht. Den Digest zeigt `docker buildx imagetools inspect mcr.microsoft.com/playwright:v<Version>-noble`.

Die CI prüft den neuen Stand beim Push, mit einer Ausnahme: `actions/setup-node` benutzt nur der Deploy.
