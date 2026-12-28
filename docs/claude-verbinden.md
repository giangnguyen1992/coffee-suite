# Claude verbinden

Claude liest Bohnzo über den MCP-Server unter `/mcp`, trägt dort ein, was jemand sagt, und legt Vorschläge ab. Claude Code verbindest du so mit `pnpm dev`:

```sh
claude mcp add --transport http bohnzo http://localhost:5173/mcp --header "Authorization: Bearer <MCP_SCHLUESSEL>"
```

In der Claude-App legst du einen eigenen Connector mit der Adresse `https://bohnzo.giangnguyen.de/mcp` an. Je nach Dialog trägst du den Schlüssel anders ein:

- Unter „API key“ wählst du „Authorization: Bearer“ und gibst nur den Schlüssel ein.
- Unter „Request headers“ heißt der Header `Authorization`, und vor den Schlüssel gehört `Bearer `.
