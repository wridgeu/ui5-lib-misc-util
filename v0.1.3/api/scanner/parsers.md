# `ui5/misc/util/scanner/parsers`

Source: [`packages/lib/src/scanner/parsers.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/scanner/parsers.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/scanner/parsers)

```ts
import {
	alphaInput,
	pipe,
	stripLeadingZeros
} from "ui5/misc/util/scanner/parsers";
```

#### `alphaInput` (function, named export, @since 0.1.0)

SAP ALPHA input conversion (`CONVERSION_EXIT_ALPHA_INPUT`): left-pads `raw` with `0` characters to `width` only when `raw` consists exclusively of ASCII digits (`/^\d+$/`). Alphanumeric values (such as `"MAT-01"` or `"abc"`), empty strings, values already at or above `width`, and invalid widths (non-integer or `<= 0`) are returned unchanged.

Signature: `alphaInput(raw: string, width: number): string`

#### `pipe` (function, named export, @since 0.1.0)

Pipes parsers left-to-right into a single parser. The first parser in the list receives the raw value; each subsequent parser receives the previous parser's output. An empty `pipe()` returns an identity function.

Signature: `pipe(...parsers: readonly ((value: string) => string)[]): (value: string) => string`

#### `stripLeadingZeros` (function, named export, @since 0.1.0)

Strips every leading `0` character from `raw`. An all-zero input collapses to a single `"0"` rather than the empty string so numeric roundtrips stay well-defined. An empty input stays empty.

Signature: `stripLeadingZeros(raw: string): string`
