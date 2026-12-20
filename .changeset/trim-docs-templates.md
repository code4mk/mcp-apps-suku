---
"@code4mk-dev/suku-cli": minor
---

Remove the `shared-ui` template, and trim the documentation.

**`suku create --template shared-ui` no longer exists.** Four templates
remain: `basic`, `mock-only`, `multi-tool`, `dashboard`. Asking for the
removed one fails with the list of what is available rather than a stack
trace.

The pattern it demonstrated — several tools pointing at one UI resource
— still works and is still documented under "Several tools to one UI",
now with the trade-off stated: every tool loads the whole UI, and the
branch grows a case each time, which is why all four templates keep one
entry per tool.

Documentation is now four pages plus the decision records. The
specification and its implementation checklist are gone; they described
the build of the framework rather than its use, and had started to
disagree with the code. `docs/security-review.md` becomes
`docs/security.md`, rewritten to lead with the two guarantees a consumer
actually needs: no environment value reaches the bundle unless named
`SUKU_PUBLIC_*`, and the mock is a local development tool that a
production build will not quietly include.
