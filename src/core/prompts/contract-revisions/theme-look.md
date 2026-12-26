# The first mate sets an own theme's look

The approved plan for styling (INF-18568, part 2; the captain's "allow styling customization generally") gives a person's own theme an optional look of five checked values, and this is its INF-18606 build.
`app_change`'s `own-theme` line now tells the first mate, in its one home, the line itself:

- `look.corners`, `look.lines`, `look.glow`, `look.quietText` and `look.scrollBar`, each with its range and what is usual, and to set only what the person's words ask;
- for words about the look alone, such as square corners or whiter card text, to change the own theme the window wears, or save one like the theme it wears, and wear it, all without asking;
- that `like` also takes `dark` and `light`, so a person who wears neither a built-in theme nor their own keeps their colors;
- that status dots stay round, that spacing, pictures and style sheets are not part of a theme, and that field outlines, the focus ring and the bar are kept readable too, each move named in `moved`;
- that saving replaces the look with the colors, so a changed theme is read whole first.

The `theme` line loses its sentence "A theme changes colors only.", which is no longer so; nothing else is removed.

`app_change`'s lines are served through `app_state` when an area is read, not in the fixed part, so the fixed context does not grow; a read that lists the theme lines costs about 400 tokens more, by characters over four.
