# @code4mk-dev/suku-cli

The `suku` command: scaffold [Suku](https://github.com/code4mk/mcp-apps-suku)
projects and run the build system.

```bash
npm install -g @code4mk-dev/suku-cli

suku create          # asks where it goes and which template
cd my-app
pnpm install
pnpm dev
```

Or answer with flags and it asks nothing, so a script never blocks:

```bash
suku create my-app --template multi-tool
```

`pnpm dev` needs no MCP server and no host: the UI renders from
fixtures, with an inspector for switching scenarios.

## Templates

```bash
suku create --list
suku create my-app --template dashboard
```

| Template | What you get |
| --- | --- |
| `basic` | One tool, one UI, a TypeScript MCP server. |
| `mock-only` | Four UIs, no server at all. |
| `multi-tool` | Four tools, four independent UIs. **The default.** |
| `dashboard` | Metrics, tables, filters, every loading and error state. |

Each is generated from the example of the same name in the repository,
so what you scaffold is the code the test suite runs on. CI fails if the
two drift apart.

## It does not own your build

Only `create` is implemented here. `dev`, `build`, `preview`, `entries`
and `mock` are handed to the `@code4mk-dev/mcp-suku-vite` installed **in
your project**.

That is deliberate. A global CLI carrying its own copy of the build
system would decide how every project on the machine builds, and
upgrading the CLI would quietly change the output of a project that
pinned a version on purpose. This package is a launcher; the project
owns its build.

So a global install is optional. These are the same:

```bash
suku dev            # global CLI, delegating
pnpm dev            # the project's own script
pnpm exec suku dev  # the project's own copy
```

The global install exists so `suku create` works before a project does.

## Flags

```text
suku create <dir> [--template <name>] [--name <pkg>] [--force]
suku create --list

  --template <name>   Template to use (default: basic)
  --name <pkg>        Package name (default: the directory name)
  --force             Write into a directory that is not empty
  --version           Print the CLI version
```

`create` does not install dependencies or initialise git: which package
manager, which registry, and whether the directory is its own repository
are your decisions.

## Licence

MIT © code4mk
