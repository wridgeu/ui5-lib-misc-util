> [Docs](../README.md) › Architecture › Messaging Pipeline

# Messaging V2/V4 Pipeline

Architectural overview of how [`MessageHandler`](../modules/messaging.md) ([`packages/lib/src/messaging/MessageHandler.ts`](../../packages/lib/src/messaging/MessageHandler.ts)) integrates with UI5's `sap/ui/core/Messaging` and OData V2/V4 `MessageProcessor` streams.

---

## Scope & Ownership

`MessageHandler` is a **component-scoped** `sap.ui.core.message.MessageProcessor` subclass:

1. Normalizes user-facing notifications across three display surfaces (`Toast`, `Box`, `Popover`).
2. Registers itself with `sap/ui/core/Messaging` on construction and tags messages added via `addMessage()` with `processor: this`. Calling `clearMessages()` or `destroy()` drops only messages owned by this handler without wiping messages from OData models or sibling components.
3. Subscribes to external `MessageProcessor` instances (V2 or V4 `ODataModel`) via `attachToModel()` to observe backend messages and route them through an optional custom dispatcher.
4. Remains **i18n-agnostic**: every method takes plain resolved strings.

---

## OData V2 vs. V4 Three-Layer Pipeline

Backend errors arrive through three layers depending on how the service reports them:

```text
SAP Backend / OData Service
  ├── Layer A: Protocol parsing (standard OData error body, `sap-message` / `sap-messages` header)
  │     └── Parsed natively by UI5's `ODataMessageParser` (V2) or OData V4 model
  │         → lands in `sap/ui/core/Messaging` (global MessageModel) and fires `messageChange`
  │
  ├── Layer B: Observation & surface dispatch (`attachToModel()`)
  │     └── `MessageHandler` observes the model's `messageChange` events
  │         → filters, transforms, deduplicates, and dispatches to the configured surface / dispatcher
  │         (for transport / HTTP errors handled directly in `catch`, call `handleHttpError()`)
  │
  └── Layer C: Application-level synthesis (HTTP 200 with embedded error, or non-standard header)
        └── Consumer inspects response payload / header and publishes via
            `Messaging.updateMessages([], messages)` with `processor: model`
            (so `messageChange` fires and flows through Layer B; `addMessage()` /
            `Messaging.addMessages()` do not fire `messageChange`)
```

### V2 vs. V4 Mechanics

| Concern                | OData V2 (`sap.ui.model.odata.v2.ODataModel`)                                                                                                                                                               | OData V4 (`sap.ui.model.odata.v4.ODataModel`)                                   |
| :--------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ |
| Built-in parsing       | `ODataMessageParser` parses error bodies and `sap-message` response headers                                                                                                                                 | Built-in V4 parser handles `error.details` and `sap-messages` headers           |
| Non-standard headers   | Read in `requestCompleted` / custom header list and lifted into `Messaging`                                                                                                                                 | Read via side-channel fetch or custom response hook and lifted into `Messaging` |
| HTTP status shape      | `V2ODataError.statusCode` (number, or string in batched responses; `handleHttpError` reads `status ?? statusCode` and coerces strings via `Number()`)                                                       | Native `Error` with numeric `status`                                            |
| Subscription lifecycle | `attachToModel(model, options?)` returns `void`; re-attaching the same model replaces the prior subscription; detach explicitly with `detachFromModel(model)` or let `destroy()` clean up all subscriptions | Same `attachToModel` / `detachFromModel` / `destroy` lifecycle                  |

Passing `this` to `attachToModel()` throws immediately to prevent an infinite re-entry loop where messages added by the handler re-trigger its own dispatcher.

For worked Layer A/B/C examples, see [Recipes: `odata`](../recipes/odata.md).

---

## HTTP Error Categorization

`handleHttpError()` runs the status through the active categorizer (replaceable via `setCategorize(fn)`; pass `undefined` to restore the default) and folds per-call `HttpErrorOptions` overrides over the category defaults before calling `show()`.

Because `MessageHandler` is component-scoped, a categorizer installed via `setCategorize()` applies to every view in the component. Views that override it temporarily should clear it on route exit rather than waiting for `onExit`, since UI5 routers keep views alive across navigation.

---

## Teardown & Global State Safety

`sap/ui/core/Messaging` is page-global. In an SAP Fiori Launchpad (FLP), navigating away destroys the app's `UIComponent` without reloading the page. Calling `messageHandler.destroy()` in `Component.exit()`:

1. Marks the handler destroyed and detaches every `messageChange` listener registered via `attachToModel()`, releasing the `MessageModel` dedupe observer.
2. Settles any pending `confirm()` callbacks (with `-1` or the already-pressed index), pending `show()` `onClose` callbacks (for open `Box` dialogs, with `null`), and `showMessageView()` callbacks before tearing down dialogs, preventing late callbacks from firing against a destroyed view.
3. Closes tracked `MessageBox` dialogs and destroys any active `MessageView` dialog.
4. Calls `super.destroy()`, unregistering the `MessageProcessor` and removing all messages scoped to it.
