sap.ui.define(["sap/base/Log", "sap/ui/base/Object"], function (Log, BaseObject) {
  "use strict";

  const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketActionRouter");

  /**
   * Default PCP custom header field that carries the routing key in PCP mode.
   * Override per-router via {@link WebSocketActionRouterOptions.actionHeader}
   * when the peer pins a different field name (e.g. `"X-Action"`,
   * `"messageType"`). Inbound body decoding is controlled separately by
   * {@link WebSocketActionRouterOptions.pcpBodyDecoding} (see
   * {@link PcpBodyDecoding}). If the peer also carries a different envelope or
   * header contract, drop the router and subscribe to the service's `message`
   * event directly via {@link WebSocketService.attachMessage} (or
   * `attachEvent("message", ...)`).
   */
  const DEFAULT_ACTION_HEADER = "action";

  /**
   * Turns an untyped payload into a typed value. Either a synchronous Standard
   * Schema, or a synchronous function that returns the value or throws. Both
   * must run synchronously (asynchronous schemas or functions returning a
   * thenable are refused with a `TypeError`, logged, reported to `onError`, and
   * skipped). A function can also be an explicit unchecked cast,
   * `(data) => data as Order`, which keeps the assertion visible at the call
   * site.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   */

  /**
   * The type a {@link Parser} produces. The Standard Schema branch is checked
   * first because some schemas (ArkType) are also callable.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   */

  /**
   * Thrown, and logged by the router, when a Standard Schema reports issues.
   *
   * Defined per-module (separate from `odata`'s `SchemaValidationError`) so each
   * module remains independently extractable with no cross-module imports.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   */
  class SchemaValidationError extends Error {
    issues;
    constructor(label, issues) {
      super(`${label}: payload failed schema validation: ${issues.map(i => i.message).join("; ")}`);
      this.name = "SchemaValidationError";
      this.issues = issues;
    }
  }
  function isPromiseLike(value) {
    return value !== null && (typeof value === "object" || typeof value === "function") && "then" in value && typeof value.then === "function";
  }

  /**
   * Applies a parser synchronously. Dispatch is synchronous and in frame order,
   * so a schema that validates asynchronously is refused rather than awaited.
   */
  function runParser(parse, data, label) {
    if (!("~standard" in parse)) {
      const parsed = parse(data);
      if (isPromiseLike(parsed)) {
        // Suppress any unhandled rejection from the refused async parser.
        void Promise.resolve(parsed).catch(() => {});
        throw new TypeError(`${label}: asynchronous parser functions are not supported`);
      }
      return parsed;
    }
    const result = parse["~standard"].validate(data);
    if (isPromiseLike(result)) {
      // Suppress any unhandled rejection from the refused async validation.
      void Promise.resolve(result).catch(() => {});
      throw new TypeError(`${label}: asynchronous schema validation is not supported`);
    }
    if (result.issues) throw new SchemaValidationError(label, result.issues);
    return result.value;
  }

  /**
   * Controls how inbound PCP message bodies are decoded before reaching action
   * handlers or parsers.
   *
   * - `"auto"` (default): empty body yields `undefined`; any other body is
   *   JSON-parsed when valid JSON (including JSON scalars) and otherwise passed
   *   through as a raw string. **Caveat:** bare numeric text bodies such as
   *   18-digit EWM SSCCs (`"340123450000000017"`) are parsed as JS `number`
   *   (losing precision beyond `Number.MAX_SAFE_INTEGER` and failing `z.string()`
   *   schemas). Use `"structured"` or `"raw"` for ABAP APC/PCP channels that
   *   send bare numeric/text bodies.
   * - `"structured"`: empty body yields `undefined`; only JSON objects (`{...}`)
   *   and arrays (`[...]`) are JSON-parsed, leaving bare numbers, booleans, and
   *   plain text untouched as strings.
   * - `"raw"`: empty body yields `undefined`; non-empty bodies are never
   *   JSON-parsed and always arrive as raw strings.
   *
   * Inbound-only: outbound {@link WebSocketActionRouter.sendAction} in PCP mode
   * always `JSON.stringify`-encodes non-`undefined` payloads.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   */

  /**
   * Context passed to {@link WebSocketActionRouterOptions.onError}.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   */

  /**
   * Action handler signature registered on {@link WebSocketActionRouter}.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   */

  /**
   * Configuration options for {@link WebSocketActionRouter}.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   */
  /**
   * Opt-in action-routing facade composed on top of a {@link WebSocketService}.
   *
   * The router subscribes to the service's `message` event in its constructor
   * and runs its own dispatch logic on every inbound frame. It does not interpose
   * on the transport: consumers can attach additional `message` listeners on the
   * service directly to observe raw frames in parallel with router dispatch.
   *
   * Wire format:
   * - PCP mode: routing key in the configured `actionHeader` PCP custom header
   *   field (default `"action"`), payload in the body decoded per
   *   {@link PcpBodyDecoding}, and all PCP headers forwarded as the second
   *   handler argument.
   * - Plain mode: `{ action, data }` JSON envelope in the body.
   *
   * Action names are matched verbatim. No case folding, no whitespace
   * normalization. The empty string is a legal action name (PCP v1.0 spec
   * permits empty `field-value`). Multiple handlers may subscribe to the same
   * action name (e.g. sibling views in a FlexibleColumnLayout); each registration
   * returns an unsubscribe function.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   */
  const WebSocketActionRouter = BaseObject.extend("ui5.misc.util.websocket.WebSocketActionRouter", {
    /**
     * Composes the router with the given transport. Attaches the internal
     * `message` listener immediately. Call {@link destroy} to detach it when done.
     *
     * @param service - the underlying transport.
     * @param options - optional router configuration.
     */
    constructor: function _constructor(service, options) {
      BaseObject.prototype.constructor.call(this);
      this._registry = new Map();
      this._destroyed = false;
      this._service = service;
      this._actionHeader = options?.actionHeader ?? DEFAULT_ACTION_HEADER;
      this._pcpBodyDecoding = options?.pcpBodyDecoding ?? "auto";
      this._onUnhandledAction = options?.onUnhandledAction;
      this._onError = options?.onError;
      this._onMessageBound = this._onMessage.bind(this);
      this._service.attachMessage(this._onMessageBound);
    },
    registerAction: function _registerAction(actionName, parseOrHandler, handler) {
      if (this._destroyed) {
        logger.warning("WebSocketActionRouter.registerAction: called after destroy(); ignoring");
        return () => {};
      }
      let registration;
      if (handler === undefined) {
        const fn = parseOrHandler;
        registration = {
          handler: fn,
          dispatch: fn
        };
      } else {
        const parse = parseOrHandler;
        const label = `WebSocketActionRouter: action "${actionName}"`;
        registration = {
          handler,
          dispatch: (data, pcpFields) => handler(runParser(parse, data, label), pcpFields)
        };
      }
      let entries = this._registry.get(actionName);
      if (!entries) {
        entries = new Set();
        this._registry.set(actionName, entries);
      }
      entries.add(registration);
      return () => {
        const current = this._registry.get(actionName);
        if (!current) return;
        current.delete(registration);
        if (current.size === 0) this._registry.delete(actionName);
      };
    },
    /**
     * Removes all registrations matching `handler` for `actionName`.
     * No-op if not registered.
     *
     * `handler` is required to prevent a view's `onExit` from accidentally
     * wiping sibling views' subscriptions on a shared component-scoped router.
     * For explicit bulk removal, use {@link unregisterAllActions}.
     *
     * `handler` is typed `ActionHandler<never>` so typed handlers registered via
     * `registerAction(name, parse, handler)` can be passed without a cast
     * (function parameters are contravariant).
     */
    unregisterAction: function _unregisterAction(actionName, handler) {
      const entries = this._registry.get(actionName);
      if (!entries) return;
      for (const entry of entries) {
        if (entry.handler === handler) {
          entries.delete(entry);
        }
      }
      if (entries.size === 0) this._registry.delete(actionName);
    },
    /**
     * Removes all handlers registered for `actionName`, or clears the entire
     * action registry when `actionName` is omitted. No-op if nothing matches.
     *
     * @param actionName - Optional action name to clear; omit to clear all actions
     * @since 0.1.0
     */
    unregisterAllActions: function _unregisterAllActions(actionName) {
      if (actionName === undefined) {
        this._registry.clear();
        return;
      }
      this._registry.delete(actionName);
    },
    /**
     * Sends an action-routed frame. Picks the wire format based on the
     * underlying socket type:
     *
     * - PCP mode: `data` is JSON-serialized into the body, `action` is emitted
     *   in the configured `actionHeader` PCP custom header field (default
     *   `"action"`), merged with any extra `pcpFields` (`actionHeader` always
     *   takes precedence). `data === undefined` (or non-JSON-serializable
     *   values whose `JSON.stringify` returns `undefined`) sends an empty body.
     * - Plain mode: emits the `{ action, data }` JSON envelope as the body.
     *   Passing `pcpFields` on a plain WebSocket logs a warning and ignores
     *   them (the payload is still sent).
     *
     * On a plain (non-PCP) socket, `data === undefined` results in
     * `JSON.stringify({ action })` (the `data` key is dropped entirely),
     * so the receiving peer sees `data: undefined`. To send an explicit
     * null body cross-mode, pass `null` rather than `undefined`.
     *
     * `JSON.stringify` failures (e.g. circular payloads) are caught and
     * logged. The frame is dropped and `false` is returned rather than throwing.
     * Calls after {@link destroy} log a warning and return `false`.
     *
     * @returns `true` if the frame was sent on an open socket, `false` otherwise.
     */
    sendAction: function _sendAction(action, data, pcpFields) {
      if (this._destroyed) {
        logger.warning("WebSocketActionRouter.sendAction: called after destroy(); ignoring");
        return false;
      }
      try {
        if (this._service.isPCP()) {
          const body = data === undefined ? "" : JSON.stringify(data) ?? "";
          return this._service.send(body, {
            ...pcpFields,
            [this._actionHeader]: action
          });
        }
        if (pcpFields !== undefined) {
          logger.warning("WebSocketActionRouter.sendAction: pcpFields ignored on a plain WebSocket (no header channel)");
        }
        return this._service.send(JSON.stringify({
          action,
          data
        }));
      } catch (error) {
        logger.error(`WebSocketActionRouter.sendAction: failed to encode frame for action "${action}"`, error instanceof Error ? error.message : String(error));
        return false;
      }
    },
    /**
     * Returns whether {@link destroy} has been called on this router.
     *
     * @returns `true` once `destroy()` was called
     * @since 0.1.0
     */
    isDestroyed: function _isDestroyed() {
      return this._destroyed;
    },
    /**
     * Detaches the internal `message` listener from the composed service (when
     * it has not already been destroyed), clears the action registry, and tears
     * down the BaseObject. Does not close or destroy the underlying
     * {@link WebSocketService}. Idempotent.
     */
    destroy: function _destroy() {
      if (this._destroyed) return;
      this._destroyed = true;
      if (!this._service.isDestroyed()) {
        this._service.detachMessage(this._onMessageBound);
      }
      this._registry.clear();
      BaseObject.prototype.destroy.call(this);
    },
    _notifyError: function _notifyError(error, context) {
      if (!this._onError) return;
      try {
        this._onError(error, context);
      } catch (hookError) {
        logger.error("WebSocketActionRouter: onError hook threw", hookError instanceof Error ? hookError.message : String(hookError));
      }
    },
    _notifyUnhandled: function _notifyUnhandled(action, payload, pcpFields) {
      if (!this._onUnhandledAction) return;
      try {
        this._onUnhandledAction(action, payload, pcpFields);
      } catch (hookError) {
        logger.error("WebSocketActionRouter: onUnhandledAction hook threw", hookError instanceof Error ? hookError.message : String(hookError));
      }
    },
    _decodeFrame: function _decodeFrame(data, pcpFields) {
      if (pcpFields !== undefined) {
        const headerAction = pcpFields[this._actionHeader];
        if (typeof headerAction !== "string") return null;
        return {
          action: headerAction,
          payload: decodePcpBody(data, this._pcpBodyDecoding)
        };
      }
      const decoded = parseEnvelope(data);
      return decoded === null ? null : {
        action: decoded.action,
        payload: decoded.data
      };
    },
    _onMessage: function _onMessage(event) {
      if (this._destroyed) return;
      const params = event.getParameters();
      const data = params.data;
      const pcpFields = params.pcpFields;
      const decoded = this._decodeFrame(data, pcpFields);
      if (decoded === null) {
        const error = new Error("WebSocketActionRouter: frame could not be routed (missing or invalid action)");
        if (!this._onError) {
          logger.warning(error.message);
        }
        this._notifyError(error, {
          rawData: data,
          pcpFields
        });
        return;
      }
      const {
        action,
        payload
      } = decoded;
      const entries = this._registry.get(action);
      if (!entries || entries.size === 0) {
        this._notifyUnhandled(action, payload, pcpFields);
        return;
      }

      // Isolate handler and parse failures: an uncaught throw must not abort
      // sibling handlers for this action or the service's fireEvent loop.
      for (const entry of Array.from(entries)) {
        if (this._destroyed) return;
        if (this._registry.get(action)?.has(entry) !== true) continue;
        try {
          entry.dispatch(payload, pcpFields);
        } catch (error) {
          logger.error(`WebSocketActionRouter: action "${action}" was not handled`, error instanceof Error ? error.message : String(error));
          this._notifyError(error, {
            action,
            rawData: data,
            pcpFields
          });
        }
      }
    }
  });
  /**
   * Parses a `{ action, data }` JSON envelope from the body. Returns `null`
   * when the body is empty, doesn't start with `{` (after RFC 8259 whitespace),
   * fails to parse as JSON, or has a missing/non-string `action` field.
   */
  function parseEnvelope(rawData) {
    // RFC 8259 §2 insignificant whitespace, then an object start.
    if (!/^[ \t\n\r]*\{/.test(rawData)) return null;
    try {
      const envelope = JSON.parse(rawData);
      if (typeof envelope.action !== "string") return null;
      return {
        action: envelope.action,
        data: envelope.data
      };
    } catch {
      return null;
    }
  }

  /**
   * Decodes a PCP frame body according to the configured {@link PcpBodyDecoding}
   * strategy. Empty body always yields `undefined`.
   */
  function decodePcpBody(rawData, mode) {
    if (rawData.length === 0) return undefined;
    if (mode === "raw") return rawData;
    if (mode === "structured" && !/^[ \t\n\r]*[{[]/.test(rawData)) {
      return rawData;
    }
    try {
      return JSON.parse(rawData);
    } catch {
      return rawData;
    }
  }
  WebSocketActionRouter.SchemaValidationError = SchemaValidationError;
  return WebSocketActionRouter;
});
//# sourceMappingURL=WebSocketActionRouter-dbg.js.map
