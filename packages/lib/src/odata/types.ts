/**
 * HTTP methods supported by OData function imports.
 */
export enum HTTPMethod {
	/** HTTP GET */
	GET = "GET",
	/** HTTP POST */
	POST = "POST",
	/** HTTP PUT */
	PUT = "PUT",
	/** HTTP PATCH */
	PATCH = "PATCH",
	/** HTTP DELETE */
	DELETE = "DELETE",
}

/** Parameters for OData read operations. */
export interface ReadParameters {
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/** OData filters applied to the read */
	filters?: import("sap/ui/model/Filter").default[];
	/** OData sorters applied to the read */
	sorters?: import("sap/ui/model/Sorter").default[];
}

/** Parameters for OData write operations (create, update, remove). */
export interface WriteParameters {
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/** Batch group ID for deferred request grouping */
	groupId?: string;
}

/** Parameters for OData function import calls. */
export interface FunctionParameters {
	/** HTTP method for the function import (default: GET) */
	httpMethod?: HTTPMethod;
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/** Batch group ID for deferred request grouping */
	groupId?: string;
}
