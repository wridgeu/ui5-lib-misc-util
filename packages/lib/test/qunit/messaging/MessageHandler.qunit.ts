sap.ui.define(
	["ui5/misc/util/messaging/MessageHandler", "ui5/misc/util/messaging/types"],
	(
		MessageHandler: typeof import("ui5/misc/util/messaging/MessageHandler").default,
		Types: typeof import("ui5/misc/util/messaging/types"),
	) => {
		"use strict";

		const { test, module } = QUnit;

		// ---------------------------------------------------------------------------
		// Helpers
		// ---------------------------------------------------------------------------

		function makeComponent(bundle?: Record<string, string>) {
			const resourceBundle = bundle
				? {
						getText: (key: string, args?: string[]) => {
							let text = bundle[key] ?? key;
							if (args) {
								args.forEach((arg, i) => {
									text = text.replace(`{${i}}`, arg);
								});
							}
							return text;
						},
					}
				: undefined;

			return {
				getModel: (name: string) => {
					if (name === "i18n" && resourceBundle) {
						return {
							getResourceBundle: () => resourceBundle,
						};
					}
					return undefined;
				},
			} as any;
		}

		// ---------------------------------------------------------------------------
		// Module loading
		// ---------------------------------------------------------------------------

		module("MessageHandler - module loading", () => {
			test("MessageHandler module is loadable", (assert) => {
				assert.ok(MessageHandler, "MessageHandler class is defined");
			});

			test("types module is loadable", (assert) => {
				assert.ok(Types.ErrorCategory, "ErrorCategory enum is defined");
				assert.ok(Types.MessageDisplayMode, "MessageDisplayMode enum is defined");
				assert.ok(Types.MessageType, "MessageType re-export is available");
			});
		});

		// ---------------------------------------------------------------------------
		// i18n binding parsing
		// ---------------------------------------------------------------------------

		module("MessageHandler - parseI18nBinding", () => {
			test("extracts key from {i18n>my.key} binding syntax", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const result = (handler as any).parseI18nBinding("{i18n>my.key}");
				assert.strictEqual(result, "my.key", "Key extracted from i18n binding");
				handler.destroy();
			});

			test("passes through plain keys unchanged", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const result = (handler as any).parseI18nBinding("some.plain.key");
				assert.strictEqual(result, "some.plain.key", "Plain key returned as-is");
				handler.destroy();
			});

			test("returns undefined for undefined input", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const result = (handler as any).parseI18nBinding(undefined);
				assert.strictEqual(result, undefined, "undefined input returns undefined");
				handler.destroy();
			});
		});

		// ---------------------------------------------------------------------------
		// Error categorization
		// ---------------------------------------------------------------------------

		module("MessageHandler - error categorization", () => {
			const { ErrorCategory } = Types;

			function categorize(status: number | undefined) {
				const handler = new MessageHandler(makeComponent());
				const error: any = { status, message: "test" };
				const result = (handler as any).categorizeHttpError(error);
				handler.destroy();
				return result;
			}

			test("status 0 maps to NETWORK", (assert) => {
				assert.strictEqual(categorize(0), ErrorCategory.NETWORK);
			});

			test("undefined status maps to NETWORK", (assert) => {
				assert.strictEqual(categorize(undefined), ErrorCategory.NETWORK);
			});

			test("status 401 maps to AUTHENTICATION", (assert) => {
				assert.strictEqual(categorize(401), ErrorCategory.AUTHENTICATION);
			});

			test("status 403 maps to AUTHORIZATION", (assert) => {
				assert.strictEqual(categorize(403), ErrorCategory.AUTHORIZATION);
			});

			test("status 404 maps to NOT_FOUND", (assert) => {
				assert.strictEqual(categorize(404), ErrorCategory.NOT_FOUND);
			});

			test("status 422 maps to VALIDATION", (assert) => {
				assert.strictEqual(categorize(422), ErrorCategory.VALIDATION);
			});

			test("status 400 maps to BUSINESS_LOGIC", (assert) => {
				assert.strictEqual(categorize(400), ErrorCategory.BUSINESS_LOGIC);
			});

			test("status 409 maps to BUSINESS_LOGIC", (assert) => {
				assert.strictEqual(categorize(409), ErrorCategory.BUSINESS_LOGIC);
			});

			test("status 500 maps to TECHNICAL", (assert) => {
				assert.strictEqual(categorize(500), ErrorCategory.TECHNICAL);
			});

			test("status 503 maps to TECHNICAL", (assert) => {
				assert.strictEqual(categorize(503), ErrorCategory.TECHNICAL);
			});

			test("statusCode property is also checked", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const error: any = { statusCode: 404, message: "test" };
				const result = (handler as any).categorizeHttpError(error);
				handler.destroy();
				assert.strictEqual(result, ErrorCategory.NOT_FOUND, "statusCode fallback works");
			});
		});

		// ---------------------------------------------------------------------------
		// getMessageModel
		// ---------------------------------------------------------------------------

		module("MessageHandler - getMessageModel", () => {
			test("returns a MessageModel instance", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const model = handler.getMessageModel();
				assert.ok(model, "getMessageModel returns a value");
				assert.ok(
					typeof model.getObject === "function",
					"Returned model has getObject method (is a Model)",
				);
				handler.destroy();
			});
		});

		// ---------------------------------------------------------------------------
		// Component-scoped independence
		// ---------------------------------------------------------------------------

		module("MessageHandler - component-scoped independence", () => {
			test("two instances are independent (not singleton)", (assert) => {
				const handler1 = new MessageHandler(makeComponent({ "msg.key": "Hello" }));
				const handler2 = new MessageHandler(makeComponent({ "msg.key": "World" }));

				assert.notStrictEqual(handler1, handler2, "Different instances");

				// Each handler uses its own resourceBundle
				const text1 = (handler1 as any).resolveText("msg.key");
				const text2 = (handler2 as any).resolveText("msg.key");

				assert.strictEqual(text1, "Hello", "Handler 1 resolves from its own bundle");
				assert.strictEqual(text2, "World", "Handler 2 resolves from its own bundle");

				handler1.destroy();
				handler2.destroy();
			});

			test("destroy completes without error", (assert) => {
				const handler = new MessageHandler(makeComponent());
				handler.destroy();
				assert.ok(true, "destroy completes");
			});
		});
	},
);
