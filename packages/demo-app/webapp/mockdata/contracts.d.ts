/** @file Server-only types for the SAP FE mock handlers. @internal */
import type { Action, MockEntityContainerContributor } from "@sap-ux/ui5-middleware-fe-mockserver";

// The middleware re-exports its request class through a CommonJS namespace.
// Derive the parameter of its public action hook without importing a transitive package.
export type ODataRequest = Parameters<
	NonNullable<MockEntityContainerContributor["executeAction"]>
>[3];

export type Entry = Record<string, unknown>;
export type ActionDefinition = Pick<Action, "name">;
export type FunctionRequest = Pick<ODataRequest, "url" | "etagReference">;

/** Only the contributor methods our mocks use. Keys and values are still untyped at this boundary. */
export interface EntityReader {
	fetchEntries(keys: Entry, request: unknown): Promise<Entry[]>;
}

export interface EntityStore extends EntityReader {
	addEntry(entry: Entry, request: FunctionRequest): Promise<void>;
	removeEntry(keys: Entry, request: FunctionRequest): Promise<void>;
}

export interface EntityLookup<T extends EntityReader = EntityReader> {
	getEntityInterface(entitySetName: string): Promise<T>;
}

/** The mock server installs the base methods and throws on every error response. */
export interface Handler<Base> {
	base: Base;
	throwError(
		message: string,
		statusCode: number,
		messageData: object,
		isSAPMessage: boolean,
	): never;
}

export type ContainerHandler = Handler<EntityLookup>;
export type ShippingHandler = Handler<EntityLookup<EntityStore>>;
