sap.ui.define(["sap/ui/base/Object", "./Parse"], function (BaseObject, ___Parse) {
  "use strict";

  const SchemaValidationError = ___Parse["SchemaValidationError"];
  const runParser = ___Parse["runParser"];
  /**
   * Tracker for an in-flight V2 request. `reject` is the entry's idempotent,
   * self-removing settle hook. `abort` is set once `runRequest` returns the V2
   * handle; before that, `destroy()` can only reject. `label` identifies the
   * call site (e.g. `read /Products`) in destroy rejection messages.
   */
  /** Idempotent settle hooks. The first call to `resolve` or `reject` wins; the rest are no-ops. */
  /**
   * Raw HTTP response metadata delivered as the second argument to OData V2
   * `success(data, response)` callbacks (datajs response shape).
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  /**
   * Envelope returned by {@link ODataV2ModelPromisifier} methods when
   * `includeResponse: true` is passed.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  /**
   * Tracks active {@link ODataV2ModelPromisifier} instances per V2 `ODataModel`
   * so `destroy()` only removes `GROUP_ID_OUT_OF_ORDER_BATCHING` once the last
   * promisifier sharing that model is torn down.
   */
  const outOfOrderGroupRefCount = new WeakMap();

  /**
   * Builds a V2 `success` callback. Without a parser it resolves with the raw
   * response; with one it settles once the parser does, so the call stays
   * pending (and `destroy()` can still reject it) while an async schema runs.
   */
  function successHandler(settle, label, parse, includeResponse = false) {
    if (parse === undefined) {
      return includeResponse ? (data, response) => settle.resolve({
        data,
        response
      }) : data => settle.resolve(data);
    }
    return (data, response) => {
      runParser(parse, data, label).then(parsed => settle.resolve(includeResponse ? {
        data: parsed,
        response
      } : parsed), settle.reject);
    };
  }

  /** What V2 `callFunction` returns when it accepted the call. */

  /**
   * HTTP methods supported by OData function imports.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * Runtime map of HTTP methods supported by OData function imports.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  const HTTPMethod = {
    /** HTTP GET */
    GET: "GET",
    /** HTTP POST */
    POST: "POST",
    /** HTTP PUT */
    PUT: "PUT",
    /** HTTP PATCH */
    PATCH: "PATCH",
    /** HTTP DELETE */
    DELETE: "DELETE"
  };

  /**
   * Parameters for OData read operations.
   *
   * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
   * `parse` or `includeResponse: true` inline to select the typed/envelope
   * {@link ODataV2ModelPromisifier#read} overloads.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * Parameters for `create`. ETag is intentionally absent: POST has no
   * `If-Match` semantics on a resource that does not yet exist. For
   * optimistic-concurrency writes use {@link UpdateOptions} /
   * {@link RemoveOptions}.
   *
   * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
   * `parse` or `includeResponse: true` inline to select the typed/envelope
   * {@link ODataV2ModelPromisifier#create} overloads.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * Parameters for `update`. Includes `eTag` for optimistic concurrency: V2
   * sends it as `If-Match`, and the server rejects with 412 Precondition Failed
   * if the entity changed since it was read. Avoid setting both `eTag` and
   * `headers["If-Match"]` simultaneously.
   *
   * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
   * `parse` or `includeResponse: true` inline to select the typed/envelope
   * {@link ODataV2ModelPromisifier#update} overloads.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * Parameters for `remove`. Same shape as {@link UpdateOptions} without `parse`.
   * `includeResponse?: false` pins the raw overload; pass `includeResponse: true`
   * inline to select the {@link V2ResponseResult} overload on
   * {@link ODataV2ModelPromisifier#remove}.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * Parameters for OData function import calls.
   *
   * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
   * `parse` or `includeResponse: true` inline to select the typed/envelope
   * {@link ODataV2ModelPromisifier#callFunction} /
   * {@link ODataV2ModelPromisifier#callFunctionWithContext} overloads.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * Parameters for {@link ODataV2ModelPromisifier#submitChanges}.
   *
   * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
   * `parse` or `includeResponse: true` inline to select the typed/envelope
   * {@link ODataV2ModelPromisifier#submitChanges} overloads.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * V2 error envelope delivered to `ODataModel.fnError` callbacks. Mirrors the
   * shape that V2 `ODataModel` constructs from the underlying HTTP response.
   * Consumers handling rejected wrapper Promises should narrow against this.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /** Wraps non-Error rejection reasons (such as V2 error envelopes) in an `Error` instance. */
  function toV2ODataError(reason) {
    if (reason instanceof Error) return reason;
    if (reason && typeof reason === "object") {
      const raw = reason;
      const message = typeof raw.message === "string" ? raw.message : String(reason);
      return Object.assign(new Error(message), raw, {
        message
      });
    }
    return new Error(String(reason));
  }

  /** The HTTP method a function import is called with. */
  const methodOf = parameters => parameters?.httpMethod ?? HTTPMethod.GET;

  /** The rejection when `contextCreated` reports that no function import matches name and method. */
  function noFunctionImport(caller, functionName, parameters) {
    return new Error(`${caller}("${functionName}"): no function import with HTTP method ${methodOf(parameters)} in metadata`);
  }

  /** The rejection when V2 `callFunction` returns no handle, which it does only for a relative name. */
  function noHandle(caller, functionName) {
    return new Error(`ODataV2ModelPromisifier.${caller}: V2 callFunction returned no request handle for "${functionName}" (function name must start with "/").`);
  }

  /**
   * Promise-based wrapper around OData V2 model operations (`read`, `create`,
   * `update`, `remove`, `callFunction`, `callFunctionWithContext`,
   * `submitChanges`). Converts the callback-style API into Promises for cleaner
   * async/await usage.
   *
   * Also registers a deferred batch group for out-of-order function import calls.
   *
   * V2-specific helper. For OData V4 models use `ODataV4ModelHelper` from the
   * same module.
   *
   * Wraps the model by composition and never destroys it. Component-scoped:
   * create in `Component.init()` and call {@link destroy} in `Component.exit()`
   * (or `onExit()` if controller-scoped) so in-flight requests are aborted and
   * the out-of-order deferred group is cleaned up.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  const ODataV2ModelPromisifier = BaseObject.extend("ui5.misc.util.odata.ODataV2ModelPromisifier", {
    /**
     * Awaits `metadataLoaded(true)` and wraps any rejection in an `Error`
     * prefixed with `"metadata load failed: "`. V2 caches its metadata Promise
     * on the model, so calling per request is effectively free.
     */
    _metadataGate: function _metadataGate() {
      return this._model.metadataLoaded(true).catch(reason => {
        const detail = reason instanceof Error ? reason.message : String(reason);
        throw new Error(`metadata load failed: ${detail}`);
      });
    },
    /**
     * Shared lifecycle of every entry point: registers the call, waits on
     * the metadata gate, then runs `runRequest` and keeps its abort handle.
     *
     * - V2 requests issued before metadata is loaded behave inconsistently,
     *   so every call waits on `metadataLoaded(true)` first.
     * - The call is registered before the gate, so `destroy()` can reject a
     *   Promise that is still waiting for metadata and has no V2 handle yet.
     *   After the gate, a destroyed helper issues no request.
     * - `destroy()` rejects before it calls `abort()`: V2's abort fires the
     *   `error` callback synchronously with a generic aborted error.
     * - `success`, `error`, `submitChanges.error` and `contextCreated` can
     *   race. `settle` is first-wins and removes the call from
     *   `_pendingHandles` on its first use.
     */
    _gatedExec: function _gatedExec(label, runRequest) {
      if (this._destroyed) {
        return Promise.reject(new Error(`ODataV2ModelPromisifier destroyed; rejected ${label}`));
      }
      return new Promise((resolveOuter, rejectOuter) => {
        let done = false;
        const settleOnce = forward => value => {
          if (done) return;
          done = true;
          this._pendingHandles.delete(pending);
          forward(value);
        };
        const settle = {
          resolve: settleOnce(resolveOuter),
          reject: settleOnce(reason => rejectOuter(toV2ODataError(reason)))
        };
        const pending = {
          label,
          reject: settle.reject
        };
        this._pendingHandles.add(pending);
        this._metadataGate().then(() => {
          if (done || this._destroyed) return;
          const handle = runRequest(settle);
          if (!done && handle?.abort) pending.abort = handle.abort.bind(handle);
        }).catch(settle.reject);
      });
    },
    /**
     * Creates a new promisifier wrapping the given OData V2 model.
     * Registers the deferred batch group for out-of-order function imports.
     *
     * @param model - The OData V2 model instance to wrap
     */
    constructor: function _constructor(model) {
      BaseObject.prototype.constructor.call(this);
      this._pendingHandles = new Set();
      this._destroyed = false;
      this._model = model;
      this._ensureOutOfOrderGroup();
      outOfOrderGroupRefCount.set(model, (outOfOrderGroupRefCount.get(model) ?? 0) + 1);
    },
    _ensureOutOfOrderGroup: function _ensureOutOfOrderGroup() {
      const deferredGroups = this._model.getDeferredGroups();
      if (!deferredGroups.includes(ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING)) {
        this._model.setDeferredGroups([...deferredGroups, ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING]);
      }
    },
    /**
     * Returns the underlying OData V2 model.
     *
     * @returns The wrapped OData model
     */
    getModel: function _getModel() {
      return this._model;
    },
    /**
     * Forwards to the wrapped model's `createKey`. Equivalent to
     * `this.getModel().createKey(...)`.
     */
    createKey: function _createKey(...args) {
      return this._model.createKey(...args);
    },
    /**
     * Returns whether {@link destroy} has been called on this promisifier.
     *
     * @returns `true` once `destroy()` was called
     * @since 0.1.0
     */
    isDestroyed: function _isDestroyed() {
      return this._destroyed;
    },
    /**
     * Aborts any in-flight requests, removes the out-of-order batching group
     * from the wrapped model's deferred-groups list once no sibling promisifier
     * shares the same model, and tears down the base object. Idempotent.
     * Pending Promises returned by this wrapper are rejected with an `Error`
     * naming the destroy, so awaiting consumers unwind instead of hanging.
     */
    destroy: function _destroy() {
      if (this._destroyed) return;
      this._destroyed = true;
      // Each reject() removes its own entry, which Set iteration tolerates.
      for (const entry of this._pendingHandles) {
        entry.reject(new Error(`ODataV2ModelPromisifier destroyed; aborted in-flight ${entry.label}`));
        try {
          entry.abort?.();
        } catch {
          // UI5 1.132+ throws while a 503 Retry-After is pending; the request then completes unobserved.
        }
      }
      const remaining = (outOfOrderGroupRefCount.get(this._model) ?? 1) - 1;
      if (remaining > 0) {
        outOfOrderGroupRefCount.set(this._model, remaining);
      } else {
        outOfOrderGroupRefCount.delete(this._model);
        const deferredGroups = this._model.getDeferredGroups();
        const filtered = deferredGroups.filter(group => group !== ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING);
        if (filtered.length !== deferredGroups.length) {
          this._model.setDeferredGroups(filtered);
        }
      }
      BaseObject.prototype.destroy.call(this);
    },
    read: function _read(path, parameters) {
      const label = `read ${path}`;
      return this._gatedExec(label, settle => this._model.read(path, {
        urlParameters: parameters?.urlParameters,
        filters: parameters?.filters,
        sorters: parameters?.sorters,
        // @ts-expect-error - @openui5/types omits `headers` from ODataModel.read's parameter bag because the upstream public JSDoc on `read` does not document it; runtime honors the field. Verified still divergent through @openui5/types 1.146.
        headers: parameters?.headers,
        groupId: parameters?.groupId,
        context: parameters?.context,
        updateAggregatedMessages: parameters?.updateAggregatedMessages,
        success: successHandler(settle, label, parameters?.parse, parameters?.includeResponse),
        error: settle.reject
      }));
    },
    create: function _create(path, data, parameters) {
      const label = `create ${path}`;
      return this._gatedExec(label, settle => this._model.create(path, data, {
        urlParameters: parameters?.urlParameters,
        groupId: parameters?.groupId,
        headers: parameters?.headers,
        refreshAfterChange: parameters?.refreshAfterChange,
        changeSetId: parameters?.changeSetId,
        context: parameters?.context,
        success: successHandler(settle, label, parameters?.parse, parameters?.includeResponse),
        error: settle.reject
      }));
    },
    update: function _update(path, data, parameters) {
      const label = `update ${path}`;
      return this._gatedExec(label, settle => this._model.update(path, data, {
        urlParameters: parameters?.urlParameters,
        groupId: parameters?.groupId,
        headers: parameters?.headers,
        eTag: parameters?.eTag,
        refreshAfterChange: parameters?.refreshAfterChange,
        changeSetId: parameters?.changeSetId,
        context: parameters?.context,
        success: successHandler(settle, label, parameters?.parse, parameters?.includeResponse),
        error: settle.reject
      }));
    },
    remove: function _remove(path, parameters) {
      const includeResponse = parameters?.includeResponse === true;
      return this._gatedExec(`remove ${path}`, ({
        resolve,
        reject
      }) => this._model.remove(path, {
        urlParameters: parameters?.urlParameters,
        groupId: parameters?.groupId,
        headers: parameters?.headers,
        eTag: parameters?.eTag,
        refreshAfterChange: parameters?.refreshAfterChange,
        changeSetId: parameters?.changeSetId,
        context: parameters?.context,
        success: (_data, response) => resolve(includeResponse ? {
          data: undefined,
          response
        } : undefined),
        error: reject
      }));
    },
    callFunction: function _callFunction(functionName, parameters) {
      const label = `callFunction ${functionName}`;
      return this._gatedExec(label, settle => {
        const handle = this._callFunction(functionName, parameters, successHandler(settle, label, parameters?.parse, parameters?.includeResponse), settle.reject);

        // V2 calls neither `success` nor `error` when the name lacks a
        // leading slash (no handle returned) or when no function import
        // matches name and method (only `contextCreated` rejects).
        if (!handle) {
          settle.reject(noHandle("callFunction", functionName));
          return handle;
        }
        handle.contextCreated().catch(() => {
          settle.reject(noFunctionImport("callFunction", functionName, parameters));
        });
        this._submitOutOfOrder(parameters, settle.reject);
        return handle;
      });
    },
    callFunctionWithContext: function _callFunctionWithContext(functionName, parameters) {
      const label = `callFunctionWithContext ${functionName}`;
      const includeResponse = parameters?.includeResponse === true;
      return this._gatedExec(label, ({
        resolve,
        reject
      }) => {
        let contextPromise;
        let pendingParsed;
        const settleWithContext = (parsed, response) => {
          if (!contextPromise) {
            pendingParsed = {
              value: parsed,
              response
            };
            return;
          }
          void contextPromise.then(created => resolve(includeResponse ? {
            result: parsed,
            context: created,
            response
          } : {
            result: parsed,
            context: created
          }), () => reject(noFunctionImport("callFunctionWithContext", functionName, parameters)));
        };
        const success = (result, response) => {
          if (result === undefined) {
            reject(new Error(`callFunctionWithContext("${functionName}"): backend returned no entity; use callFunction for void-returning functions`));
            return;
          }
          successHandler({
            resolve: parsed => settleWithContext(parsed, response),
            reject
          }, label, parameters?.parse)(result);
        };
        const handle = this._callFunction(functionName, parameters, success, reject);
        if (!handle) {
          reject(noHandle("callFunctionWithContext", functionName));
          return handle;
        }
        // V2 rejects `contextCreated` without calling `error` when no
        // function import matches name and method.
        contextPromise = handle.contextCreated();
        void contextPromise.catch(() => reject(noFunctionImport("callFunctionWithContext", functionName, parameters)));
        if (pendingParsed) {
          settleWithContext(pendingParsed.value, pendingParsed.response);
        }
        this._submitOutOfOrder(parameters, reject);
        return handle;
      });
    },
    submitChanges: function _submitChanges(groupIdOrOptions) {
      const options = typeof groupIdOrOptions === "string" ? {
        groupId: groupIdOrOptions
      } : groupIdOrOptions;
      const label = options?.groupId ? `submitChanges ${options.groupId}` : "submitChanges";
      return this._gatedExec(label, settle => this._model.submitChanges({
        groupId: options?.groupId,
        success: successHandler(settle, label, options?.parse, options?.includeResponse),
        error: settle.reject
      }));
    },
    /** Issues `model.callFunction` with the mapped parameters. */_callFunction: function _callFunction2(functionName, parameters, success, error) {
      if (parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING) {
        this._ensureOutOfOrderGroup();
      }
      return this._model.callFunction(functionName, {
        method: methodOf(parameters),
        urlParameters: parameters?.urlParameters,
        groupId: parameters?.groupId,
        headers: parameters?.headers,
        eTag: parameters?.eTag,
        refreshAfterChange: parameters?.refreshAfterChange,
        changeSetId: parameters?.changeSetId,
        success,
        error
      });
    },
    /**
     * Submits the out-of-order group right away when the call uses it. A submit
     * error and the call's own `error` can both settle; the first one wins.
     */
    _submitOutOfOrder: function _submitOutOfOrder(parameters, reject) {
      if (parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING) {
        this._model.submitChanges({
          groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
          error: reject
        });
      }
    }
  });
  /**
   * Deferred group ID used for function imports that should be submitted
   * immediately. Auto-submission applies only to {@link callFunction} and
   * {@link callFunctionWithContext}.
   */
  ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING = "OUT_OF_ORDER_BATCHING";
  ODataV2ModelPromisifier.SchemaValidationError = SchemaValidationError;
  ODataV2ModelPromisifier.HTTPMethod = HTTPMethod;
  return ODataV2ModelPromisifier;
});
//# sourceMappingURL=ODataV2ModelPromisifier-dbg.js.map
