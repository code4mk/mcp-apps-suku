# Suku

A React and TypeScript framework for building [MCP Apps](https://github.com/modelcontextprotocol/ext-apps).

One project. Multiple independent UIs. Shared framework. One build system. Server-optional development.

> **Status: pre-alpha.** Nothing is published yet. See [`docs/suku-task.md`](docs/suku-task.md) for progress.

## What it does

Write React components, get independently packaged UI resources that any MCP server can register.

- **Multiple UIs per project.** Each tool's UI builds into its own directory, with its own runtime and assets. Nothing is shared between them.
- **Develop without a server.** A mock transport feeds your components realistic data from typed fixtures, so UI work needs no MCP server and no MCP host. Toggle it with one environment variable.
- **Server-language independent.** Suku produces resources and a manifest. Register them from TypeScript, Python, or anything else.

## Packages

| Package | Purpose |
| --- | --- |
| `@code4mk/mcp-suku-core` | Framework-independent runtime |
| `@code4mk/mcp-suku-react` | Provider, context, hooks |
| `@code4mk/mcp-suku-vite` | Build system, config, CLI |
| `@code4mk/mcp-suku-mock` | Mock transport and fixtures (dev only) |

## Development

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

Requires Node 20.19+ and pnpm 10+.

## Documentation

- [Technical specification](docs/suku-spec.md)
- [Implementation task list](docs/suku-task.md)

## License

MIT © code4mk
