# GridEngine snapshot fixtures

`engine-snapshots.ts` pins the behavioural output of `calculateLayout()`
against a set of curated input grids. Each entry is
`{ input: { items, maxCols, maxRows }, expected: [ { gridX, gridY, spanX, spanY, layout, redistributed } ] }`;
item enum strings (`fillDirection`, `fillScope`) are PascalCase per the
library's UI5 enum convention.

Goldens were originally derived from the prototype's snapshot driver;
regenerate them with `npm run test:regen-snapshots` (from `packages/lib`).
Fixtures live in a `.ts` module rather than `.json` so the
UI5 AMD loader can pull them in synchronously alongside the engine
under test; the runtime shape is still a plain JSON object.
