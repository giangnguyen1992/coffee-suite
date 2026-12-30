## Agent skills

### Issue tracker

Issues and specs are tracked as GitHub issues in `giangnguyen1992/coffee-suite`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Code

- **Names, comments and test titles** are English, with the terms from `GLOSSARY.md`: `drink`, `recipeVersion`, `saveBag`. This also applies to files, CSS classes and MCP tools. Tools are named like functions, in camelCase: `shotAnsehen`, even where a ticket writes `shot_ansehen`.
- **What stays German** is what the person sees or what is stored outside the repo: app texts; tables, columns, stored values (also in code: `'immer-wieder'`) and migrations; fields in stored JSON and downloaded curves; addresses with the folders in `src/routes`, parameters, anchors and files in `static`; profile names on the Fellow; descriptions, skills and answers that Claude passes on; `betrieb/` with its file names, jobs, variables, volume and cookie; ticket texts. The full table is in #124, the reason in `docs/adr/0001-german-names-outside-the-code.md`. App texts are written with umlauts, tables and columns without, new ones too.
- **Transition:** Existing German code stays until its ticket comes up, new code is English.
- **Tables:** Only one module writes to each table, all modules may read. Which one is in `lint/tabellen.ts`.
- **SQL** lives only in the modules, in `src/testpult` also in `leeren.ts` and `alteGetraenke.ts`. Pages, remote functions and MCP tools call modules.
- **MCP code** never imports `theke` or `maschine`: Claude only records and suggests; only what someone taps in the app reaches the machine.
- **`{@html}`** is forbidden. No tool reports it, so the review watches for it.
- **The comparison with the real Fellow** (`pnpm abgleich --echt`) is started only by Giang, never by an agent.
- **Deploy and restore:** An agent starts either one only after Giang's yes. How to do it is in `betrieb/README.md`. The approval on GitHub is given only by Giang, never by an agent, not even via the API.
