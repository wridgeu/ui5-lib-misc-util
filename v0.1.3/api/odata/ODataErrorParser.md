# `ui5/misc/util/odata/ODataErrorParser`

Source: [`packages/lib/src/odata/ODataErrorParser.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/odata/ODataErrorParser.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/ODataErrorParser)

```ts
import {
	extractODataErrorMessages,
	extractODataErrorText,
	type ExtractODataErrorTextOptions,
	type ODataErrorMessage,
	type ODataErrorSeverity
} from "ui5/misc/util/odata/ODataErrorParser";
```

#### `extractODataErrorMessages` (function, named export, @since 0.1.0)

Extracts structured error messages from an OData V2 or V4 error, SAP Gateway error envelope, `AggregateError` (e.g. from `ODataV4ModelHelper#submitBatch`), or generic `Error` / string rejection.

Signature: `extractODataErrorMessages(error: unknown): ODataErrorMessage[]`

- `error`: - Any rejected value or OData error envelope
- Returns: Deduplicated array of extracted messages (empty when none found)

#### `extractODataErrorText` (function, named export, @since 0.1.0)

Extracts a human-readable error text from an OData V2 or V4 error, joining extracted messages with `options.separator` (default `"\n"`).

Signature: `extractODataErrorText(error: unknown, options: ExtractODataErrorTextOptions & {
    fallback: string;
}): string`; `extractODataErrorText(error: unknown, options?: ExtractODataErrorTextOptions): string | undefined`

- `error`: - Any rejected value or OData error envelope
- `options`: - Optional separator and fallback text
- Returns: Joined error text, or `options.fallback` / `undefined` when none found

#### `ExtractODataErrorTextOptions` (interface, named export, type-only import, @since 0.1.0)

Options for `extractODataErrorText`.

Members: `separator?: string | undefined`, `fallback?: string | undefined`

#### `ODataErrorMessage` (interface, named export, type-only import, @since 0.1.0)

A single structured error entry extracted from an OData V2 or V4 error.

Members: `message: string`, `code?: string | undefined`, `severity?: ODataErrorSeverity | undefined`, `target?: string | undefined`

#### `ODataErrorSeverity` (type, named export, type-only import, @since 0.1.0)

Normalized severity of a parsed SAP Gateway / OData error message.

Values: `error`, `warning`, `info`, `success`
