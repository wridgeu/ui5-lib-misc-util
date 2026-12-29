# `ui5/misc/util/spatial/A11yHints`

Source: [`packages/lib/src/spatial/A11yHints.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/A11yHints.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/A11yHints)

```ts
import { type A11yHint, getA11yHints } from "ui5/misc/util/spatial/A11yHints";
```

#### `A11yHint` (interface, named export, type-only import, @since 0.1.0)

Screen-reader hint descriptor emitted for locked/pinned grid items.

Members: `id: string`, `text: string`

#### `getA11yHints` (function, named export, @since 0.1.0)

Screen-reader hints for the opt-outs: locked (cannot be moved) and pinned (cannot be displaced). `keyPrefix` selects the control's message keys (`{prefix}_A11Y_IMMOVABLE`, `{prefix}_A11Y_NONDISPLACEABLE`).

Signature: `getA11yHints(item: HintItem, keyPrefix: string): A11yHint[]`

- `item`: - The cell whose movement restrictions should be announced.
- `keyPrefix`: - Use `CELLGRID` or `BASICCELLGRID` for the corresponding control.
- Returns: One hint per restriction. Render each hint's text under its ID and reference those IDs from the cell. Unrestricted items return an empty array.
