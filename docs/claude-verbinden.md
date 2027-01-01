# Claude verbinden

Claude liest Bohnzo über den MCP-Server unter `/mcp`, trägt dort ein, was jemand sagt, und legt Vorschläge ab. Claude Code verbindest du so mit `pnpm dev`:

```sh
claude mcp add --transport http bohnzo http://localhost:5173/mcp --header "Authorization: Bearer <MCP_SCHLUESSEL>"
```

In der Claude-App legst du einen eigenen Connector mit der Adresse `https://bohnzo.giangnguyen.de/mcp` an. Je nach Dialog trägst du den Schlüssel anders ein:

- Unter „API key“ wählst du „Authorization: Bearer“ und gibst nur den Schlüssel ein.
- Unter „Request headers“ heißt der Header `Authorization`, und vor den Schlüssel gehört `Bearer `.

## Bilder hochladen

Damit Claude Bilder von Kaffeetüten selbst hochladen kann, muss sein Code ins Internet dürfen. Erlaub in den Einstellungen von Claude unter „Capabilities“ die Adresse `bohnzo.giangnguyen.de`. Produktbilder aus Shops holt Claude nur, wenn auch deren Adressen erlaubt sind oder gleich alle.

Das Tool `bildHochladen` gibt Claude dafür eine Adresse unter `/bildannahme/`. Sie braucht kein Haushaltspasswort, gilt aber nur zehn Minuten, für eine Bohne und für ein Bild.
