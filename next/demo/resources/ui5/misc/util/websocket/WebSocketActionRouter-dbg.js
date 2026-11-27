sap.ui.define(["sap/base/Log", "sap/ui/base/Object"], function (Log, BaseObject) {
  "use strict";

  const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketActionRouter");

  /**
   * Default PCP custom header field that carries the routing key in PCP mode.
   * Override per-router via {@link WebSocketActionRouterOptions.actionHeader}
   * when the peer pins a different field name (e.g. `"X-Action"`,
   * `"messageType"`). The body shape contract is unchanged: JSON or empty.
   * If the peer also carries a different body shape, drop the router and
   * subscribe to the service's `message` event directly via
   * {@link WebSocketService.attachMessage} (or `attachEvent("message", ...)`).
   */
  const DEFAULT_ACTION_HEADER = "action";

  /**
   * Turns an untyped payload into a typed value. Either a synchronous Standard
   * Schema, or a function that returns the value or throws. A function can also
   * be an explicit unchecked cast, `(data) => data as Order`, which keeps the
   * assertion visible at the call site.
   */

  /**
   * The type a {@link Parser} produces. The Standard Schema branch is checked
   * first because some schemas (ArkType) are also callable.
   */

  /** Thrown, and logged by the router, when a Standard Schema reports issues. */
  class SchemaValidationError extends Error {
    issues;
    constructor(label, issues) {
      super(`${label}: payload failed schema validation: ${issues.map(i => i.message).join("; ")}`);
      this.name = "SchemaValidationError";
      this.issues = issues;
    }
  }

  /**
   * Applies a parser synchronously. Dispatch is synchronous and in frame order,
   * so a schema that validates asynchronously is refused rather than awaited.
   */
  function runParser(parse, data, label) {
    if (!("~standard" in parse)) return parse(data);
    const result = parse["~standard"].validate(data);
    if (result instanceof Promise) {
      throw new TypeError(`${label}: asynchronous schema validation is not supported`);
    }
    if (result.issues) throw new SchemaValidationError(label, result.issues);
    return result.value;
  }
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
   *   field (default `"action"`), payload in the body. Body is JSON-decoded
   *   when valid JSON; otherwise passed through as a raw string.
   * - Plain mode: `{ action, data }` JSON envelope in the body.
   *
   * Action names are matched verbatim. No case folding, no whitespace
   * normalization. The empty string is a legal action name (PCP v1.0 spec
   * permits empty `field-value`). Re-registering the same name silently
   * replaces the previous handler.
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
     * @param options - optional router configuration. `actionHeader`
     *   overrides the PCP routing-key header field name (defaults to
     *   `"action"`).
     */
    constructor: function _constructor(service, options) {
      BaseObject.prototype.constructor.call(this);
      this._registry = new Map();
      this._destroyed = false;
      this._service = service;
      this._actionHeader = options?.actionHeader ?? DEFAULT_ACTION_HEADER;
      this._onMessageBound = this._onMessage.bind(this);
      this._service.attachMessage(this._onMessageBound);
    },
    registerAction: function _registerAction(actionName, parseOrHandler, handler) {
      if (this._destroyed) return;
      if (handler === undefined) {
        this._registry.set(actionName, parseOrHandler);
        return;
      }
      const parse = parseOrHandler;
      const label = `WebSocketActionRouter: action "${actionName}"`;
      this._registry.set(actionName, data => handler(runParser(parse, data, label)));
    },
    /**
     * Removes a previously registered action handler. No-op if the name is
     * not registered.
     */
    unregisterAction: function _unregisterAction(actionName) {
      this._registry.delete(actionName);
    },
    /**
     * Sends an action-routed frame. Picks the wire format based on the
     * underlying socket type:
     *
     * - PCP mode: `data` is JSON-serialized into the body, `action` is emitted
     *   in the configured `actionHeader` PCP custom header field (default
     *   `"action"`). `data === undefined` sends an empty body.
     * - Plain mode: emits the `{ action, data }` JSON envelope as the body.
     *
     * On a plain (non-PCP) socket, `data === undefined` results in
     * `JSON.stringify({ action })` (the `data` key is dropped entirely),
     * so the receiving peer sees `data: undefined`. To send an explicit
     * null body cross-mode, pass `null` rather than `undefined`.
     *
     * `JSON.stringify` failures (e.g. circular payloads) are caught and
     * logged. The frame is dropped rather than thrown at the caller.
     */
    sendAction: function _sendAction(action, data) {
      if (this._destroyed) return;
      try {
        if (this._service.isPCP()) {
          const body = data === undefined ? "" : JSON.stringify(data);
          this._service.send(body, {
            [this._actionHeader]: action
          });
          return;
        }
        this._service.send(JSON.stringify({
          action,
          data
        }));
      } catch (error) {
        logger.error(`WebSocketActionRouter.sendAction: failed to encode frame for action "${action}"`, error instanceof Error ? error.message : String(error));
      }
    },
    /**
     * Detaches the internal `message` listener from the composed service (when
     * it has not already been destroyed), clears the action registry, and tears
     * down the BaseObject. Idempotent.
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
    _onMessage: function _onMessage(event) {
      if (this._destroyed) return;
      const params = event.getParameters();
      const data = params.data;
      const pcpFields = params.pcpFields;
      let action;
      let payload;
      if (pcpFields !== undefined) {
        if (typeof pcpFields[this._actionHeader] === "string") {
          action = pcpFields[this._actionHeader];
          payload = tryParseJsonBody(data);
        }
      } else {
        const decoded = parseEnvelope(data);
        if (decoded !== null) {
          action = decoded.action;
          payload = decoded.data;
        }
      }
      if (action === undefined) return;
      const handler = this._registry.get(action);
      if (handler === undefined) return;

      // Isolate handler and parse failures: an uncaught throw would abort the
      // service's fireEvent loop and skip the remaining "message" listeners
      // for this frame.
      try {
        handler(payload);
      } catch (error) {
        logger.error(`WebSocketActionRouter: action "${action}" was not handled`, error instanceof Error ? error.message : String(error));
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
   * Best-effort JSON decode for a PCP body. The body is either JSON (when the
   * sender used {@link WebSocketActionRouter.sendAction} with any `data`
   * argument, including JSON scalars such as `null`, numbers, booleans, and
   * strings) or an opaque text / base64 blob. Empty body yields `undefined`;
   * everything else round-trips as JSON when parseable, raw string otherwise.
   */
  function tryParseJsonBody(rawData) {
    if (rawData.length === 0) return undefined;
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
