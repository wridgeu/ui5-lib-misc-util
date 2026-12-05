sap.ui.define(["sap/ui/base/Object", "./Parse"], function (BaseObject, ___Parse) {
  "use strict";

  const SchemaValidationError = ___Parse["SchemaValidationError"];
  const runParser = ___Parse["runParser"];
  /**
   * Key property values of an entity, in OData JSON format: `Edm.Int64`,
   * `Edm.Decimal` and `Edm.Guid` values are strings.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  /**
   * An entity addressed by its entity set and complete key.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  /**
   * Options for {@link ODataV4ModelHelper#requestObject}.
   *
   * Reads run on the model's default group. On an application (API) group they
   * wait for someone else's `submitBatch`, so give the helper a model whose
   * default group is `$auto` or `$direct`.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  /**
   * Options for {@link ODataV4ModelHelper#requestList}. Reads run on the model's
   * default group, as for {@link RequestObjectOptions}.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  /**
   * Options for {@link ODataV4ModelHelper#invoke}.
   *
   * Not supported: `bReplaceWithRVC`, `$$inheritExpandSelect`, and binding
   * parameters on the operation binding.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  /** A helper call that has not settled yet. */
  /** One overload of an action or function in the $metadata JSON (`ODataMetaModel#requestData`). */
  /** The resolved operation: the name to put in the binding path and the overload that shapes the result. */
  function fail(method, message) {
    return new Error(`ODataV4ModelHelper.${method}: ${message}`);
  }

  /** The rejection for a call in flight at destroy. The request may still go out, so it does not say "aborted". */
  function destroyedError(label) {
    return new Error("ODataV4ModelHelper destroyed; rejected in-flight " + label + " (the request may still be sent)");
  }
  function checkAbsolute(path, method) {
    if (!path.startsWith("/")) throw fail(method, `path must be absolute: ${path}`);
  }
  function entitySetMetaPath(target, method) {
    if (target.entitySet === "" || target.entitySet.startsWith("/")) {
      throw fail(method, `entitySet must be a non-empty name without a leading "/": ${target.entitySet}`);
    }
    return "/" + target.entitySet;
  }

  /** Runtime guard for JavaScript callers; the parameter types already exclude `$$groupId`. */
  function rejectGroupId(parameters, method) {
    if (parameters?.$$groupId !== undefined) {
      throw fail(method, "$$groupId is not supported; reads use the model's default group");
    }
  }

  /** Strips one trailing "(...)" and checks the name's shape against how it is addressed. */
  function operationName(operation, bound) {
    const name = operation.replace(/\(\.\.\.\)$/, "");
    if (name === "" || name.includes("(") || name.includes("/")) {
      throw fail("invoke", `invalid operation name '${operation}'`);
    }
    if (!bound && name.includes(".")) {
      throw fail("invoke", `unbound operations are addressed by their ActionImport/FunctionImport name, not the qualified name, got '${operation}'`);
    }
    return name;
  }
  const isEntityTarget = entity => typeof entity === "object" && entity !== null && "entitySet" in entity;
  const isBoundTo = (overload, type) => overload.$IsBound === true && overload.$Parameter?.[0]?.$Type === type && overload.$Parameter[0].$isCollection !== true;

  /**
   * Unwraps primitive, enum, and collection results from `{ value }`; everything else passes through
   * unchanged, including the `{}` that UI5 makes of an action's 204 to carry the ETag.
   */
  async function resultOf(meta, overload, data) {
    const returnType = overload?.$ReturnType;
    if (returnType === undefined) return data;
    const unwrapped = returnType.$isCollection === true || returnType.$Type.startsWith("Edm.") || (await meta.requestObject("/" + returnType.$Type))?.$kind === "EnumType";
    return unwrapped ? data?.value : data;
  }

  /** Finds the one loaded operation named `name`, in any schema, that is bound to `type`. */
  async function qualify(meta, name, type) {
    const data = await meta.requestData();
    const matches = Object.keys(data).filter(key => {
      const value = data[key];
      return key.endsWith("." + name) && Array.isArray(value) && value.some(overload => isBoundTo(overload, type));
    });
    if (matches.length === 1) return matches[0];
    throw fail("invoke", matches.length === 0 ? `no operation '${name}' bound to ${type} in the loaded $metadata; check the name and the entity, or pass the namespace-qualified name for an operation from a referenced service` : `'${name}' is ambiguous for ${type}: ${matches.join(", ")}; pass the namespace-qualified name`);
  }

  /**
   * Promise-first helper around an OData V4 `ODataModel` for freestyle
   * controllers: one-shot entity and list reads, bound and unbound operations,
   * and batch submission with per-call failure aggregation.
   *
   * Every data call creates its own binding, awaits UI5, reads plain data and
   * destroys the binding once UI5 has settled. An optional `parse` step (a
   * Standard Schema or a function, the same contract as
   * `ODataV2ModelPromisifier`) types the result; without it the result is
   * `unknown`.
   *
   * Reads always run on the model's default group and are never part of
   * {@link #submitBatch}. Operations can be parked on an application group and
   * sent together with `submitBatch`, which reports every failed call.
   *
   * Wraps the model by composition and never destroys it. Component-scoped:
   * create in `Component.init()`, destroy in `Component.exit()`.
   *
   * @example
   * const helper = new ODataV4ModelHelper(component.getModel() as ODataModel);
   * const order = await helper.requestObject(
   *   { entitySet: "Orders", key: { OrderID: 10248 } },
   *   { parameters: { $select: "OrderID,ShipName" }, parse: Order },
   * );
   * void helper.invoke("Confirm", { entity: { entitySet: "Orders", key: { OrderID: 10248 } }, groupId: "save" });
   * void helper.invoke("Confirm", { entity: { entitySet: "Orders", key: { OrderID: 10249 } }, groupId: "save" });
   * await helper.submitBatch("save"); // rejects with an AggregateError of the failed calls' reasons
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  const ODataV4ModelHelper = BaseObject.extend("ui5.misc.util.odata.ODataV4ModelHelper", {
    /**
     * @param model - The OData V4 model to wrap
     */
    constructor: function _constructor(model) {
      BaseObject.prototype.constructor.call(this);
      this._pending = new Set();
      this._batchRejectors = new Set();
      /** Active `submitBatch(groupId)` waiters, used to re-submit strict-handling confirmations on API groups. */
      this._activeSubmits = new Map();
      this._resubmitTimers = new Map();
      this._destroyed = false;
      /** Plain bound operation names resolved by `qualify`, keyed `<entity type>/<name>`; failed lookups are not stored. */
      this._qualified = new Map();
      this._model = model;
    },
    /**
     * Returns the underlying OData V4 model.
     *
     * @returns The wrapped OData V4 model
     * @since 0.1.0
     */
    getModel: function _getModel() {
      return this._model;
    },
    /**
     * Registers the call synchronously, runs `work`, applies `parse` and
     * settles once: the first of success, failure or `destroy()` wins.
     * `queued` resolves on `markQueued()`, when `work` settles, or on destroy.
     */
    _run: function _run(label, groupId, parse, work) {
      if (this._destroyed) {
        return Promise.reject(new Error("ODataV4ModelHelper destroyed; rejected " + label));
      }
      const {
        promise,
        resolve,
        reject
      } = Promise.withResolvers();
      const {
        promise: queued,
        resolve: markQueued
      } = Promise.withResolvers();
      const entry = {
        label,
        groupId,
        promise,
        queued,
        reject,
        markQueued
      };
      this._pending.add(entry);
      const settle = async () => {
        try {
          const data = await work(markQueued);
          markQueued();
          if (this._destroyed) return;
          resolve(parse === undefined ? data : await runParser(parse, data, label));
        } catch (error) {
          markQueued();
          reject(error);
        } finally {
          this._pending.delete(entry);
        }
      };
      void settle();
      return promise;
    },
    /** Absolute entity path from a string (verbatim) or an EntityTarget (key predicate from metadata). */_entityPath: async function _entityPath(target, method) {
      if (typeof target === "string") {
        checkAbsolute(target, method);
        return target;
      }
      const metaPath = entitySetMetaPath(target, method);
      const predicate = await this._model.requestKeyPredicate(metaPath, target.key);
      if (predicate === undefined) {
        throw fail(method, `incomplete key for ${target.entitySet}: got [${Object.keys(target.key).join(", ")}]`);
      }
      return metaPath + predicate;
    },
    requestObject: function _requestObject(target, options) {
      const label = `requestObject ${typeof target === "string" ? target : target.entitySet}`;
      return this._run(label, undefined, options?.parse, async () => {
        rejectGroupId(options?.parameters, "requestObject");
        const path = await this._entityPath(target, "requestObject");
        if (this._destroyed) return undefined;
        const binding = this._model.bindContext(path, undefined, options?.parameters);
        try {
          return await binding.getBoundContext().requestObject();
        } finally {
          binding.destroy();
        }
      });
    },
    requestList: function _requestList(path, options) {
      return this._run(`requestList ${path}`, undefined, options?.parse, async () => {
        checkAbsolute(path, "requestList");
        rejectGroupId(options?.parameters, "requestList");
        const length = options?.length;
        if (length !== undefined && !(length > 0)) {
          throw fail("requestList", `length must be > 0, got ${length}`);
        }
        const effectiveLength = length ?? Infinity;
        const binding = this._model.bindList(path, undefined, options?.sorters, options?.filters, options?.parameters);
        try {
          const contexts = await binding.requestContexts(options?.start ?? 0, effectiveLength);
          if (effectiveLength === Infinity && !binding.isLengthFinal()) {
            throw fail("requestList", `server-driven paging truncated the result of ${path} at ${contexts.length} rows; pass start/length to page`);
          }
          // Unwrap before destroy: destroying the binding destroys its contexts.
          return contexts.map(context => context.getObject());
        } finally {
          binding.destroy();
        }
      });
    },
    invoke: function _invoke(operation, options) {
      const entity = options?.entity;
      const parent = entity !== undefined && !isEntityTarget(entity) ? entity : undefined;
      // The group UI5 will lock (ODataBinding#getGroupId): the Context's own group, else the
      // model's. Taken before any await, so a submitBatch right after this call covers it.
      let groupId;
      try {
        groupId = options?.groupId ?? parent?.getGroupId() ?? this._model.getGroupId();
      } catch (error) {
        // A destroyed Context throws from getGroupId(); keep invoke() promise-only.
        return Promise.reject(error);
      }
      return this._run(`invoke ${operation}`, groupId, options?.parse, async markQueued => {
        if (groupId === "$stream") {
          throw fail("invoke", "the $stream group is not supported; pass another groupId (a Context entity's group is used when omitted)");
        }
        const name = operationName(operation, entity !== undefined);
        const resolved = entity === undefined ? await this._unboundOperation(name) : await this._boundOperation(name, entity);
        const path = await this._operationPath(resolved.name, entity);
        if (this._destroyed) return undefined;
        const binding = this._model.bindContext(path, parent);
        try {
          for (const [key, value] of Object.entries(options?.parameters ?? {})) {
            if (value !== undefined) binding.setParameter(key, value);
          }
          const userStrictHandler = options?.onStrictHandlingFailed;
          const onStrictHandlingFailed = userStrictHandler ? async messages => {
            const confirmed = await userStrictHandler(messages);
            if (confirmed && !this._destroyed) {
              this._resubmitIfWaiting(groupId);
            }
            return confirmed;
          } : undefined;
          const invoked = binding.invoke(options?.groupId, options?.ignoreETag, onStrictHandlingFailed);
          markQueued();
          const rvc = await invoked;
          // Read before destroy: destroying the binding also destroys the RVC.
          const data = await (rvc ?? binding).requestObject();
          return await resultOf(this._model.getMetaModel(), resolved.overload, data);
        } finally {
          // An unsubmitted API-group invoke retains its binding and queued request until model destroy, because this block runs only after `invoked` settles.
          binding.destroy();
        }
      });
    },
    /** Resolves an ActionImport/FunctionImport to its unbound overload. */_unboundOperation: async function _unboundOperation(name) {
      const meta = this._model.getMetaModel();
      const imported = await meta.requestObject("/" + name);
      const qualified = imported?.$Action ?? imported?.$Function;
      if (qualified === undefined) {
        throw fail("invoke", `no ActionImport or FunctionImport '${name}' in $metadata`);
      }
      const overloads = await meta.requestObject("/" + qualified);
      return {
        name,
        overload: overloads?.find(overload => !overload.$IsBound)
      };
    },
    /** Resolves a plain or qualified bound name to the qualified name and its overload for the entity's type. */_boundOperation: async function _boundOperation(name, entity) {
      const meta = this._model.getMetaModel();
      const metaPath = isEntityTarget(entity) ? entitySetMetaPath(entity, "invoke") : meta.getMetaPath(entity.getPath());
      const type = await meta.requestObject(metaPath + "/$Type");
      if (type === undefined) throw fail("invoke", `no entity type at ${metaPath} in $metadata`);
      const key = `${type}/${name}`;
      let qualified = name.includes(".") ? name : this._qualified.get(key);
      if (qualified === undefined) {
        qualified = await qualify(meta, name, type);
        this._qualified.set(key, qualified);
      }
      const overloads = await meta.requestObject("/" + qualified);
      const overload = overloads?.find(candidate => isBoundTo(candidate, type));
      if (overload === undefined) {
        throw fail("invoke", `'${qualified}' has no overload bound to ${type}`);
      }
      return {
        name: qualified,
        overload
      };
    },
    /** Binding path: absolute for unbound and EntityTarget-bound calls, relative to a Context otherwise. */_operationPath: async function _operationPath(name, entity) {
      if (entity === undefined) return `/${name}(...)`;
      if (!isEntityTarget(entity)) return `${name}(...)`;
      return `${await this._entityPath(entity, "invoke")}/${name}(...)`;
    },
    /**
     * Submits an application group and reports every helper call in it.
     *
     * Waits until each helper `invoke` still pending in `groupId` at this moment
     * has enqueued its request, then calls `model.submitBatch(groupId)`.
     * A call that a previous submit left unsettled is aggregated again.
     *
     * Not covered: helper calls that already settled (they reject on their own
     * promise), helper reads, and other requests in the group (control PATCHes,
     * creates), which are submitted but not aggregated.
     *
     * @param groupId - The application group to submit
     * @returns A promise that resolves when every covered call succeeded. It
     *   rejects with UI5's error when the whole $batch fails, otherwise with an
     *   `AggregateError` of the failed calls' reasons, and with a "destroyed"
     *   error when `destroy()` runs before the batch settles.
     */
    submitBatch: async function _submitBatch(groupId) {
      if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
      const calls = [...this._pending].filter(e => e.groupId === groupId);
      // Handled up front: destroy() or a whole-batch failure may make us throw before allSettled attaches.
      for (const e of calls) e.promise.catch(() => {});
      await Promise.all(calls.map(e => e.queued));
      if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
      const {
        promise: abortRace,
        reject: abortBatch
      } = Promise.withResolvers();
      abortRace.catch(() => {});
      const rejectOnDestroy = () => abortBatch(destroyedError(`submitBatch ${groupId}`));
      this._batchRejectors.add(rejectOnDestroy);
      let groupWaiters = this._activeSubmits.get(groupId);
      if (!groupWaiters) {
        groupWaiters = new Set();
        this._activeSubmits.set(groupId, groupWaiters);
      }
      groupWaiters.add(abortBatch);
      try {
        // The async wrapper turns a sync throw ($direct, invalid id) into a rejection.
        // Await the batch first (raced against destroy) so a model.submitBatch failure
        // rejects immediately even if UI5 never settled the parked calls.
        await Promise.race([(async () => this._model.submitBatch(groupId))(), abortRace]);
        if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
        const results = await Promise.race([Promise.allSettled(calls.map(e => e.promise)), abortRace]);
        if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
        const errors = results.flatMap(r => r.status === "rejected" ? [r.reason] : []);
        if (errors.length) {
          throw new AggregateError(errors, `ODataV4ModelHelper.submitBatch: ${errors.length} of ${calls.length} calls in group ${groupId} failed`);
        }
      } finally {
        this._batchRejectors.delete(rejectOnDestroy);
        groupWaiters.delete(abortBatch);
        if (groupWaiters.size === 0) this._activeSubmits.delete(groupId);
      }
    },
    /**
     * When `onStrictHandlingFailed` resolves `true` on an API group, UI5's
     * `_SingleCache#post` re-queues the confirmed action on the same group after
     * the first `$batch` has already finished. If `submitBatch(groupId)` is
     * currently waiting on calls in that group, submit the follow-up batch on
     * the next macrotask once UI5's microtask continuation has enqueued the retry.
     */
    _resubmitIfWaiting: function _resubmitIfWaiting(groupId) {
      if (this._resubmitTimers.has(groupId)) return;
      const timer = setTimeout(() => {
        this._resubmitTimers.delete(groupId);
        if (this._destroyed) return;
        const waiters = this._activeSubmits.get(groupId);
        if (!waiters || waiters.size === 0) return;
        void (async () => this._model.submitBatch(groupId))().catch(error => {
          for (const rejectWaiter of waiters) rejectWaiter(error);
        });
      }, 0);
      this._resubmitTimers.set(groupId, timer);
    },
    /**
     * Returns whether {@link destroy} has been called on this helper.
     *
     * @returns `true` once `destroy()` was called
     * @since 0.1.0
     */
    isDestroyed: function _isDestroyed() {
      return this._destroyed;
    },
    /**
     * Idempotent. Rejects in-flight helper calls. Does not cancel queued or sent requests: an invoke parked on
     * an application group is still sent by any later `model.submitBatch` of that group. Never destroys the model.
     * Each call's binding is destroyed by that call once UI5 settles.
     */
    destroy: function _destroy() {
      if (this._destroyed) return;
      this._destroyed = true;
      for (const timer of this._resubmitTimers.values()) clearTimeout(timer);
      this._resubmitTimers.clear();
      const inFlight = [...this._pending];
      this._pending.clear();
      for (const entry of inFlight) {
        entry.markQueued();
        entry.reject(destroyedError(entry.label));
      }
      const batchRejectors = [...this._batchRejectors];
      this._batchRejectors.clear();
      for (const rejectBatch of batchRejectors) rejectBatch();
      BaseObject.prototype.destroy.call(this);
    }
  });
  ODataV4ModelHelper.SchemaValidationError = SchemaValidationError;
  return ODataV4ModelHelper;
});
//# sourceMappingURL=ODataV4ModelHelper-dbg.js.map
