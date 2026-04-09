import type MessageType from "sap/ui/core/message/MessageType";

/**
 * HTTP error categories derived from status codes.
 */
export enum ErrorCategory {
	/** Network-level failure (status 0 or undefined) */
	NETWORK = "NETWORK",
	/** Validation error (HTTP 422) */
	VALIDATION = "VALIDATION",
	/** Authentication required (HTTP 401) */
	AUTHENTICATION = "AUTHENTICATION",
	/** Insufficient permissions (HTTP 403) */
	AUTHORIZATION = "AUTHORIZATION",
	/** Resource not found (HTTP 404) */
	NOT_FOUND = "NOT_FOUND",
	/** Client error in the 4xx range (excluding specific codes above) */
	BUSINESS_LOGIC = "BUSINESS_LOGIC",
	/** Server error in the 5xx range */
	TECHNICAL = "TECHNICAL",
	/** Unrecognized status code */
	UNKNOWN = "UNKNOWN",
}

/**
 * Controls how a message is displayed to the user.
 */
export enum MessageDisplayMode {
	/** Display in a MessagePopover (adds to MessageModel) */
	POPOVER = "POPOVER",
	/** Display as a MessageBox dialog */
	BOX = "BOX",
	/** Display as a transient MessageToast */
	TOAST = "TOAST",
}

/** Options for the unified MessageHandler.show() method. */
/** Options for the unified MessageHandler.show() method. */
export interface IShowOptions {
	/** The message severity */
	type: MessageType;
	/** i18n key or binding string for the message text */
	messageKey: string;
	/** Arguments for i18n text placeholders */
	messageArgs?: string[];
	/** i18n key for the dialog title */
	titleKey?: string;
	/** How to display the message (default: BOX) */
	displayMode?: MessageDisplayMode;
	/** Whether to persist the message in the MessageModel */
	persist?: boolean;
	/** Grouping key for message categorization */
	group?: string;
	/** i18n key for a detailed description */
	descriptionKey?: string;
}

/** Options for the convenience show* methods (showError, showWarning, etc.). */
export type IShowMethodOptions = Partial<Omit<IShowOptions, "type" | "messageKey">> & {
	/** Optional error object to log before displaying */
	error?: unknown;
};

/** Options for adding a message to the MessageModel without displaying it. */
export interface IAddMessageOptions {
	/** The message severity */
	type: MessageType;
	/** i18n key or binding string for the message text */
	messageKey: string;
	/** Arguments for i18n text placeholders */
	messageArgs?: string[];
	/** i18n key for a detailed description */
	descriptionKey?: string;
	/** Binding target path for the message */
	target?: string;
	/** Whether the message persists across model updates */
	persistent?: boolean;
	/** Grouping key for message categorization */
	group?: string;
}

/** Error object with HTTP status information. */
export interface IHttpError extends Error {
	/** HTTP status code (alternative property name) */
	status?: number;
	/** HTTP status code */
	statusCode?: number;
	/** HTTP status text */
	statusText?: string;
}

/** Options for handleHttpError, extending show method options with logging control. */
export interface IHttpErrorOptions extends IShowMethodOptions {
	/** Whether to log the error to the console (default: true) */
	logToConsole?: boolean;
}

/** Options for the confirmation dialog. */
export interface IConfirmOptions {
	/** i18n key for the confirmation message */
	messageKey: string;
	/** i18n key for the dialog title */
	titleKey?: string;
	/** Array of i18n keys for the action buttons */
	actions: string[];
	/** Index of the emphasized action button */
	emphasizedAction?: number;
	/** Callback receiving the index of the selected action (-1 if dismissed) */
	onClose: (selectedIndex: number) => void;
}

export { default as MessageType } from "sap/ui/core/message/MessageType";
