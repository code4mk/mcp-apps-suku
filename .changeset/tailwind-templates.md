---
"@code4mk-dev/suku-cli": minor
---

Scaffolded projects now come with Tailwind CSS v4 configured.

Every template sets up the plugin, a `dark:` variant bound to the host's
theme rather than the operating system's, and theme colours that read
the host's style variables with local fallbacks.

Tailwind is a template default, not a framework dependency: nothing in
Suku imports it, and removing the plugin and its two packages leaves a
working project.

One detail is load-bearing. Suku builds each entry with Vite's root
inside `node_modules/.suku`, and Tailwind's automatic source detection
skips `node_modules` — so each stylesheet carries an explicit `@source`.
Without it the build still succeeds and emits a stylesheet with no
utilities in it, which shows up as a completely unstyled UI and no error
anywhere.
