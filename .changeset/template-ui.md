---
"@code4mk-dev/suku-cli": minor
---

Rebuild the example and template UIs.

The examples were thin: five-row tables, flat lists, a metric card with
a number and a percentage. They laid out convincingly because nothing in
them was ever long enough to wrap, and they taught anyone scaffolding
from them a visual language that falls apart on real data.

The templates now ship a small design system — surfaces, ink, lines,
status and series colours, in light and dark, built on the host style
variables so a host that sends its own theme is matched and one that
does not still looks deliberate. On top of it: metric tiles with
sparklines, a stacked bar chart, sticky-header tables, segmented
controls, avatars, status pills that pair a dot with the word, and
skeletons that hold their space instead of spinners that do not.

The fixtures grew to match: 36 revenue rows, 14 incidents, 21 tickets,
16 messages, 12 customers. Long subjects beside short ones, labels on
some rows and not others — enough that truncation, wrapping and
overflow are visible while the template is being read rather than after
someone's own data arrives.

Templates also declare an `@` alias for their `src`, so a tool three
directories deep imports `@/shared/ui.jsx` instead of counting dots.

The chart palette was validated rather than chosen: both modes pass the
colour-vision and contrast gates against the surfaces they actually
render on, and the revenue view ships the legend, the labels and the
table together because the light-mode series sit below 3:1.
