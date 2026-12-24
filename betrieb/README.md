# Betrieb

Bohnzo läuft als Container `bohnzo-app` auf demselben Server wie der Essensplaner, hinter dessen Caddy, unter `https://bohnzo.giangnguyen.de`. Das Repo liegt dort in `/opt/bohnzo`, das Image in GHCR als `ghcr.io/giangnguyen1992/bohnzo:<Commit>`.

| Datei | Wofür |
|---|---|
| `compose.yaml` | der Container, sein Volume und das Netz `edge` |
| `deploy.sh`, `zurueckspielen.sh` | was die beiden Workflows auf dem Server aufrufen |
| `kopien.ts` | Kopien anlegen, auflisten und einspielen, läuft im Container |
| `probe.sh` | probiert das alles in der CI aus, ohne den Server |

**Ungeprüft** bis zum ersten Deploy: alles unter „Einmal einrichten“, der Weg über SSH, GHCR und die Rechte in GitHub Actions.

## Einmal einrichten

Du richtest an deinem privaten MacBook ein, dort liegen die Zugänge zum Server. `<server>` ist seine Adresse, `deploy` der Nutzer.

### 1. DNS

Lege für `bohnzo.giangnguyen.de` einen A-Record auf die IP des Servers an, wie für den Essensplaner. Danach nennt dieser Befehl die IP:

```sh
dig +short bohnzo.giangnguyen.de
```

### 2. Repo und `.env` auf dem Server

Der Server liest das private Repo mit einem eigenen Schlüssel. Alles auf dem Server, nach `ssh deploy@<server>`:

```sh
docker version                # Server mindestens 25
docker compose version        # mindestens 2.30
ssh-keygen -t ed25519 -N "" -C "bohnzo-server" -f ~/.ssh/bohnzo_repo
cat ~/.ssh/bohnzo_repo.pub    # in GitHub: Settings → Deploy keys → Add, ohne Schreibrecht
sudo mkdir -p /opt/bohnzo && sudo chown deploy /opt/bohnzo
git clone -c core.sshCommand="ssh -i ~/.ssh/bohnzo_repo -o IdentitiesOnly=yes" \
  git@github.com:giangnguyen1992/coffee-suite.git /opt/bohnzo
umask 077 && nano /opt/bohnzo/betrieb/.env
```

In die `.env` kommt je Zeile ein `NAME=Wert`, ohne Anführungszeichen und ohne Kommentar dahinter:

| Variable | Wert | |
|---|---|---|
| `HAUSHALTSPASSWORT` | ein langes Passwort, nicht das vom Entwickeln | Pflicht |
| `COOKIE_SCHLUESSEL` | aus `openssl rand -base64 32` | Pflicht |
| `MCP_SCHLUESSEL` | noch einmal aus `openssl rand -base64 32` | Pflicht |
| `FELLOW_EMAIL`, `FELLOW_PASSWORT` | der Login bei Fellow | liest die App erst, wenn sie Fellow braucht |
| `SENTRY_DSN` | aus Punkt 6. Ohne DSN lässt du die Zeile weg. | freiwillig |

`ORIGIN` steht fest in der `compose.yaml`, alles andere im Image. Eine geänderte `.env` gilt nach dem nächsten Deploy, auch desselben Commits.

Welche Fellow die App benutzt, entscheidet der Ort:

| Ort | Fellow |
|---|---|
| `BOHNZO_ORT=server`, steht fest im Image | die echte. `FELLOW_HOST` darf nicht gesetzt sein, sonst startet die App nicht. |
| überall sonst | nur die simulierte unter `FELLOW_HOST`. Fehlt die Variable, spricht die App mit keiner Fellow. |

### 3. Secrets in GitHub, Image für den Server

Auf dem MacBook, im Repo:

```sh
ssh-keygen -t ed25519 -N "" -C "bohnzo-deploy" -f ~/.ssh/bohnzo_deploy
ssh-copy-id -i ~/.ssh/bohnzo_deploy.pub deploy@<server>
gh secret set VPS_HOST --body "<server>"
gh secret set VPS_USER --body "deploy"
gh secret set VPS_SSH_KEY < ~/.ssh/bohnzo_deploy
```

Hol dann den Schlüssel des Servers in eine Datei und vergleiche ihn:

```sh
ssh-keyscan -t ed25519 <server> > ~/.ssh/bohnzo_host_key    # auf dem MacBook
ssh-keygen -lf ~/.ssh/bohnzo_host_key                       # auf dem MacBook
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub            # auf dem Server
```

Zeigen die beiden letzten Befehle denselben Fingerabdruck, legst du genau diese Datei ab:

```sh
gh secret set VPS_HOST_KEY < ~/.ssh/bohnzo_host_key
```

Der Server darf das Image laden, wenn er bei GHCR angemeldet ist. Ob er es vom Essensplaner her schon ist, zeigt auf dem Server:

```sh
grep ghcr.io ~/.docker/config.json
```

Findet das nichts, brauchst du ein klassisches Token mit dem Recht `read:packages`:

```sh
docker login ghcr.io -u giangnguyen1992
```

### 4. Caddy

Der Eintrag für `bohnzo.giangnguyen.de` muss zuerst auf `main` des Essensplaners sein, sonst holt der Server ihn nicht. Auf dem Server:

```sh
cd /opt/essensplaner && git pull --ff-only
grep -A3 bohnzo infra/base-stack/Caddyfile        # leer heißt: noch nicht auf main
cd infra/base-stack
docker compose -p base-stack up -d --force-recreate --no-deps caddy
docker compose -p base-stack logs --tail 30 caddy
```

Das Caddyfile hängt als einzelne Datei im Container, und `git pull` legt eine neue Datei an. Ein `caddy reload` läse deshalb weiter die alte, nur ein neuer Container sieht den Eintrag. Essensplaner und Mealie sind dabei ein paar Sekunden weg. Bis zum ersten Deploy antwortet Bohnzo mit 502.

### 5. Backup bei Hetzner

Schalte in der Hetzner Cloud Console beim Server unter „Backups“ die täglichen Backups ein. Sie kosten 20 % des Serverpreises und enthalten auch die `.env`.

### 6. Sentry

Lege in Sentry ein eigenes Projekt für Node.js an, mit einer E-Mail bei jedem neuen Fehler. Seine DSN kommt als `SENTRY_DSN` in die `.env` auf dem Server.

## Deployen

Nur nach Giangs Ja. Ohne `commit` nimmt der Workflow den jüngsten Commit von `main`, und nur mit grüner CI:

```sh
gh workflow run deploy.yml --ref main
gh workflow run deploy.yml --ref main -f commit=<Commit>
gh run list --workflow deploy.yml --limit 1
gh run watch <ID> --exit-status
```

Grün heißt: Die neue Version läuft und `/healthz` antwortet. Rot heißt: Die alte läuft wieder, mit den Daten von vorher, oder der Deploy hat gar nicht erst begonnen. Was gilt, sagt die letzte Zeile des Logs. Steht dort „Gerade läuft keine Version“, nennt sie auch die richtige Kopie.

Bricht die Verbindung ab, macht der Server allein weiter. Seine Ausgabe steht in `/opt/bohnzo/.git/bohnzo.log`, die laufende Version nennt `https://bohnzo.giangnguyen.de/_app/version.json`.

## Zurückspielen

Nur nach Giangs Ja, denn alles, was seit der Kopie dazukam, verschwindet aus der App. Ohne `kopie` steht die Liste in der Zusammenfassung des Laufs, mit `kopie` wird sie eingespielt:

```sh
gh workflow run zurueckspielen.yml --ref main
gh workflow run zurueckspielen.yml --ref main -f kopie=<Name>
```

Vorher legt der Workflow den jetzigen Stand als Kopie `vor-zurueckspielen` ab. Mit ihr kommst du wieder zurück.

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
