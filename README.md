<h1 align="center"><img src="static/maul-wort-hell.svg" alt="Bohnzo" width="260"></h1>

<p align="center">
  Barista-App für die Fellow Series 1. Merkt sich zu jedem Shot Messwerte und Geschmack<br>
  und verbessert so das Rezept für jede Person, jede Bohne und jedes Getränk.
</p>

<p align="center">
  <a href="https://github.com/giangnguyen1992/coffee-suite/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/giangnguyen1992/coffee-suite/ci.yml?branch=main&label=CI&logo=github" alt="CI"></a>
  <img src="https://img.shields.io/badge/SvelteKit-3-ff5f3c?logo=svelte&logoColor=white" alt="SvelteKit 3">
  <img src="https://img.shields.io/badge/Vite%2B-ffd53d?logo=vite&logoColor=1c2796" alt="Vite+">
  <img src="https://img.shields.io/badge/TypeScript-1c2796?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/SQLite-6d2f1c?logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/Claude-%C3%BCber_MCP-ee2f6b?logo=claude&logoColor=white" alt="Claude über MCP">
</p>

<p align="center">
  <picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/bilder/bohnzo-still.webp"><img src="docs/bilder/bohnzo.webp" alt="Film: Bohnzo stellt Fragen, dazwischen laufen Szenen aus der App" width="100%"></picture>
</p>

## Loslegen

Du brauchst Node 24 ab 24.11.0, pnpm 11 und eine `.env` nach dem Muster von `.env.example`.

```sh
pnpm install
pnpm dev       # http://localhost:5173
```

## Mehr

- [Entwickeln](docs/entwickeln.md): alle Befehle, Testpult, Variablen, Messen, Abgleich
- [Küchengerät](docs/kuechengeraet.md): die Waage einrichten
- [Claude verbinden](docs/claude-verbinden.md): der MCP-Server
- [Betrieb](betrieb/README.md): Deploy, Kopien, Server
- [Glossar](GLOSSARY.md): was die Wörter bedeuten
