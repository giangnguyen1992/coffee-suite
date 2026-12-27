## Agent skills

### Issue tracker

Issues and specs are tracked as GitHub issues in `giangnguyen1992/coffee-suite`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Code

- **Namen** sind deutsch, ohne Umlaute und mit den Begriffen aus `GLOSSARY.md`: `getraenk`, `rezeptversion`, `packungSpeichern`. Das gilt auch für Dateien, Tabellen, CSS-Klassen und MCP-Tools. Tools heißen wie Funktionen, in camelCase: `shotAnsehen`, auch wo ein Ticket `shot_ansehen` schreibt. Technische Wörter bleiben englisch: `token`, `query`, `schema`.
- **Testtitel und Kommentare** sind deutscher Text mit Umlauten.
- **Tabellen:** In jede Tabelle schreibt nur ein Modul, lesen dürfen alle Module. Welches, steht in `lint/tabellen.ts`.
- **SQL** steht nur in den Modulen, allein „Alte Getränke“ im Testpult setzt Namen per SQL. Seiten, Remote Functions und MCP-Tools rufen Module auf.
- **MCP-Code** importiert nie `theke` oder `maschine`: Claude trägt nur ein und schlägt vor, auf die Maschine kommt erst, was jemand in der App antippt.
- **`{@html}`** ist verboten. Kein Werkzeug meldet es, deshalb achtet das Review darauf.
- **Abgleich mit der echten Fellow** (`pnpm abgleich --echt`) startet nur Giang, nie ein Agent.
- **Deploy und Zurückspielen** startet ein Agent nur nach Giangs Ja. Wie es geht, steht in `betrieb/README.md`. Die Freigabe bei GitHub gibt nur Giang, nie ein Agent, auch nicht über die API.
