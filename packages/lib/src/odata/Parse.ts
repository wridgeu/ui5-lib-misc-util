import type { StandardSchemaV1 } from "@standard-schema/spec";

/**
 * Turns an untyped response into a typed value. Either a Standard Schema, or
 * a function that returns the value or throws. A function can also be an
 * explicit unchecked cast, `(data) => data as Order`, which keeps the
 * assertion visible at the call site.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export type Parser = StandardSchemaV1 | ((data: unknown) => unknown);

/**
 * The type a {@link Parser} produces. The Standard Schema branch is checked
 * first because some schemas (ArkType) are also callable. Async function
 * parsers are unwrapped via `Awaited<O>`.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export type ParserOutput<P> =
	P extends StandardSchemaV1<unknown, infer O>
		? O
		: P extends (data: unknown) => infer O
			? Awaited<O>
			: never;

/**
 * Rejection reason when a Standard Schema reports issues.
 *
 * Defined per-module (separate from `websocket`'s `SchemaValidationError`) so
 * each module remains independently extractable with no cross-module imports.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export class SchemaValidationError extends Error {
	/** Validation messages and field paths returned by the response schema. */
	public readonly issues: ReadonlyArray<StandardSchemaV1.Issue>;

	constructor(label: string, issues: ReadonlyArray<StandardSchemaV1.Issue>) {
		super(
			`${label}: response failed schema validation: ${issues.map((i) => i.message).join("; ")}`,
		);
		this.name = "SchemaValidationError";
		this.issues = issues;
	}
}

/**
 * Applies `parse`: a Standard Schema is validated (asynchronous ones are awaited), a function is called.
 *
 * @internal
 */
export async function runParser(parse: Parser, data: unknown, label: string): Promise<unknown> {
	if (!("~standard" in parse)) return parse(data);
	const result = await parse["~standard"].validate(data);
	if (result.issues) throw new SchemaValidationError(label, result.issues);
	return result.value;
}
