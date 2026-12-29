# `ui5/misc/util/odata/Parse`

Source: [`packages/lib/src/odata/Parse.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/odata/Parse.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/Parse)

```ts
import {
	type Parser,
	type ParserOutput,
	SchemaValidationError
} from "ui5/misc/util/odata/Parse";
```

#### `Parser` (type, named export, type-only import, @since 0.1.0)

Turns an untyped response into a typed value. Either a Standard Schema, or a function that returns the value or throws. A function can also be an explicit unchecked cast, `(data) => data as Order`, which keeps the assertion visible at the call site.

```ts
type Parser = StandardSchemaV1 | ((data: unknown) => unknown);
```

#### `ParserOutput<P>` (type, named export, type-only import, @since 0.1.0)

The type a `Parser` produces. The Standard Schema branch is checked first because some schemas (ArkType) are also callable. Async function parsers are unwrapped via `Awaited<O>`.

```ts
type ParserOutput<P> = P extends StandardSchemaV1<unknown, infer O>
		? O
		: P extends (data: unknown) => infer O
			? Awaited<O>
			: never;
```

#### `SchemaValidationError` (class, named export, @since 0.1.0)

Rejection reason when a Standard Schema reports issues.

Extends: `Error`

Constructor: `new SchemaValidationError(label: string, issues: readonly Issue[]): SchemaValidationError`

Members: `issues: readonly Issue[]`
