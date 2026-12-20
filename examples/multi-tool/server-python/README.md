# Python reference integration

A FastMCP server that serves the same four tools as the TypeScript one,
from the same `suku-manifest.json`, producing **byte-identical**
documents. That equality is asserted by
`packages/server/tests/crosslanguage.test.ts`.

## Run it

```bash
# From the example root, build the UI first:
pnpm --filter @code4mk-dev/suku-example-multi-tool build

cd server-python
python3 -m venv .venv
./.venv/bin/pip install -r requirements.txt
./.venv/bin/python server.py
```

## Test it

```bash
./.venv/bin/python -m pytest -q
```

## What `suku_server.py` is

A single dependency-free module: the Python equivalent of
`@code4mk-dev/mcp-suku-server`. It stays a file you copy rather than a
package, because it is small enough to read in one sitting and a Python
consumer should not take a dependency for it.

Its output must match the TypeScript helper byte for byte. If you change
one, change both, and run the cross-language test.
