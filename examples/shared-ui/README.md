# Shared UI example

Three tools, one UI resource.

```text
get_project     ┐
update_project  ├──→  apps/project-management/
delete_project  ┘
```

This is the acceptance test for `useToolInvocation()`. Without it this
example cannot be written: three tools render the same document, so the
only way to know what to show is to ask **which tool opened it**.

## Run it

```bash
pnpm install
pnpm --filter @code4mk-dev/suku-example-shared-ui dev
pnpm --filter @code4mk-dev/suku-example-shared-ui build
pnpm --filter @code4mk-dev/suku-example-shared-ui server
```

Scenarios: `updated`, `deleted`, `unknown`, `standalone`, `dark`, `slow`.
Each opens the same UI from a different tool. Switch between them in the
inspector and watch the view change with no reload and no navigation.

## Where the many-to-one mapping lives

**On the server, not in the config.** `suku.config.ts` declares one
entry. `server/index.ts` then points all three tools at it:

```ts
const ui = () => toolMeta(loaded, "project-management", { ... });

registerAppTool(server, "get_project",    { _meta: ui() }, …);
registerAppTool(server, "update_project", { _meta: ui() }, …);
registerAppTool(server, "delete_project", { _meta: ui() }, …);
```

The build does not know or care how many tools point at an entry.

## Why the result shape is not enough

Two of these three results contain a project:

```ts
get_project     → { project }
update_project  → { project, changed }
delete_project  → { deleted, projectId }
```

A UI that sniffed the shape would confuse the first two, and would be
wrong again the moment a fourth tool returned a project. The tool's
identity comes from the host in the invocation context; it is not
derived from the payload.

## The unknown-tool branch

`src/app/view.tsx` ends its switch with a visible message rather than
rendering nothing:

```tsx
default:
  return <p role="alert">This UI does not know how to render “{toolName}”.</p>;
```

Pointing a new tool at an existing resource is a one-line server change,
so this branch *will* be reached. A blank frame would be the hardest
version of that bug to report. The `unknown` scenario makes it reachable
in development.

## Entries are listed explicitly

Discovery maps one directory under `src/tools` to one entry. Here three
tools share a single entry, so `suku.config.ts` names it:

```ts
entries: { "project-management": "src/app/index.tsx" }
```
