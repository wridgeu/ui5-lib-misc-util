---
status: implemented
date: 2026-04-30
note: Shipped as the lib README recipe. The sketch's requestSideEffects(["*"]) only re-reads loaded rows; the recipe uses [""] when rows can be added or removed.
---

# WebSocket-to-OData bridge: library module or consumer concern?

**Target release:** 0.1.0

## Problem statement

Real EWM workflows (HU lock/unlock, bin status change, putaway-task assignment) arrive over SAP PCP WebSocket channels, not by polling. When an inbound WS frame signals that server-side state has changed, the consuming UI5 app needs to refresh its OData bindings. The library ships `WebSocketService` (transport) and `WebSocketActionRouter` (action dispatch) but nothing that bridges an inbound action to an OData cache-bust or a `requestSideEffects` call on a V4 binding.

This gap was flagged in the "Open follow-ups" section of the [layered redesign spec](2026-04-22-websocket-layered-redesign-design.md). This spec decides whether the library should close it with new code or document it as a consumer responsibility with a recipe.

## Constraints

**FLP lifecycle.** `WebSocketService` instances are component-scoped and torn down in `Component.exit()`. In a Fiori Launchpad, the module registry is page-scoped, so module-level closures survive across app restarts. Any bridge object that references both a WS service and an OData binding must be component-scoped and torn down in `exit()` to avoid callbacks firing into a stale component after the app is destroyed and restarted.

**V4 model semantics.** The V4 `Context#requestSideEffects(paths)` method, called on a list binding's header context (`getHeaderContext()`), is the targeted invalidation entry point. The call must be made on a specific binding's context, not on the model. The consuming app knows which binding to refresh (warehouse order list, HU aggregation, bin occupancy view); a library module would have to be told. Alternatively, a blanket `ODataModel.refresh()` invalidates all bindings on the model: simpler, but more network traffic and more re-renders.

**Consumer-specific message shapes.** EWM PCP channels do not have a single canonical frame shape. The `action` PCP header field is a convention this library established, not a protocol standard. Real ABAP push channel implementations vary: some use a different PCP header name, some put the topic in a JSON body field, some send opaque XML. Any library-level bridge must either be shape-agnostic (delegating dispatch to a consumer callback) or must make assumptions that are wrong for a non-trivial fraction of real deployments.

**Library carve-out.** The library's stated design intent is infrastructure for binding contracts, not domain orchestration. `ODataV2ModelPromisifier` wraps a framework API to make it usable; it does not decide which entity sets to read or what business logic follows a response. `WebSocketActionRouter` establishes action dispatch; it does not decide what those actions mean. A bridge that says "when action X arrives, refresh binding Y" encodes business semantics at the intersection of both domains, adding no infrastructure value: both the WS listener and the `requestSideEffects` call are single-line framework calls the consumer writes directly.

## Option A: build an `ODataPushBridge` library class

### API sketch

A new class, provisionally `ODataPushBridge`, under `packages/lib/src/odata-push/` (or folded into the `websocket` module). It takes a `WebSocketActionRouter` and an OData binding reference and lets the consumer register rules.

```ts
// Sketch only, not committed by this spec
class ODataPushBridge extends BaseObject {
	constructor(router: WebSocketActionRouter, binding: ODataListBinding);
	addRule(actionName: string, paths: string[]): void;
	destroy(): void;
}

// Consumer usage
const bridge = new ODataPushBridge(this._wsRouter, this._huListBinding);
bridge.addRule("HU_LOCK", ["HUs", "HUs/Status"]);
bridge.addRule("BIN_STATUS_CHANGE", ["*"]);
// destroy in Component.exit(), before router and service
```

### Risks

**Premature abstraction.** The bridge's entire logic is: on action name, call `requestSideEffects`. That is three lines of consumer code and zero shared algorithmic value. Extracting it adds a new module, a new public API to version, new JSDoc to maintain, a new import edge in every consumer, and a test suite, in exchange for eliminating three lines per app.

**Binding lifecycle coupling.** `ODataListBinding` instances can be destroyed and re-created during navigation. The bridge must hold a reference to the binding; if the binding is recreated, the consumer must re-register the rules. The consumer ends up managing both the bridge lifecycle and the binding lifecycle, making the bridge a net cost.

**Shape assumptions remain.** Even with a rule-based API, the consumer must still know which action names to register and which `requestSideEffects` paths to supply. The bridge provides no insight into either; the consumer is not spared any domain reasoning.

**Module independence broken.** Adding OData imports inside the websocket module, or websocket imports inside a new odata-push module, creates a cross-module dependency and breaks the "modules are independent and individually extractable" property stated in CLAUDE.md. Either module becomes harder to extract to a standalone package.

**Multiple binding targets.** Real EWM screens commonly have more than one list binding on screen (warehouse orders, HUs, bins). The bridge scales awkwardly: one bridge per binding multiplies lifecycle objects, while a multi-binding API requires a richer surface to keep in sync.

## Option B: document as a consumer concern

### Recipe sketch

Add a section to the lib README's `### websocket` block under the heading "Bridging push events to OData bindings," cross-referenced from `### odata`. The demo-app README `## websocket` section gets a short EWM-context paragraph linking to it.

V4 path, typical case:

```ts
// In Component.init(): the router is component-scoped; destroy it before the service in exit().
this._wsRouter = new WebSocketActionRouter(this._wsService);

// Targeted refresh: re-reads the structural properties of this binding's rows.
// The binding is looked up when the action fires: with IAsyncContentCreation
// the root view is not yet aggregated while init() runs.
this._wsRouter.registerAction("HU_LOCK", () => {
	const list = (this.getRootControl() as View | null)?.byId("huList");
	void (list?.getBinding("items") as ODataListBinding | undefined)
		?.getHeaderContext()
		?.requestSideEffects(["*"]);
});

// Blanket refresh: use when the affected binding is not known at
// registration time, or when multiple bindings must refresh together.
this._wsRouter.registerAction("BIN_STATUS_CHANGE", () => {
	(this.getModel("ewm") as ODataModel).refresh();
});
```

V2 path (no `requestSideEffects`):

```ts
this._wsRouter.registerAction("HU_UNLOCK", () => {
	(this.getModel() as ODataV2Model).refresh();
});
```

For consumers that sit at the transport layer instead of the router:

```ts
this._wsService.attachMessage((event) => {
	const action = event.getParameter("pcpFields")?.["action"];
	if (action === "HU_LOCK") {
		const list = (this.getRootControl() as View | null)?.byId("huList");
		void (list?.getBinding("items") as ODataListBinding | undefined)
			?.getHeaderContext()
			?.requestSideEffects(["*"]);
	}
});
```

### Where the recipe lives

The lib README `### websocket` section gets the recipe, and `### odata` gets a one-sentence cross-reference. The demo-app README `## websocket` section gets a short EWM-framing paragraph that links to the lib README recipe. It has no snippet until the pattern is wired into a demo view, because demo-app README snippets must trace to a real file in `packages/demo-app/webapp/`.

No new source files. No new imports. No new test surface.

## Decision: Option B

The library's intentional carve-out is infrastructure for binding contracts, not domain orchestration. "When business event X arrives, refresh data set Y" is domain orchestration. The recipe path delivers the one thing that is actually missing: confirmation that `registerAction` plus `requestSideEffects` is the correct wiring and where the lifecycle anchors belong.

Specific reasons Option B wins:

**No shared algorithmic value.** The bridge body is `router.registerAction(name, () => binding.getHeaderContext()?.requestSideEffects(paths))`. One line per rule. A library class adds more code than it removes.

**Binding lifecycle stays with the consumer regardless.** A library bridge class does not absorb the binding's lifecycle; the consumer still tracks when bindings are created and destroyed. The library class adds overhead without removing responsibility.

**Module independence preserved.** Keeping websocket and odata unlinked maintains their individual extractability. A bridge importing from both breaks that property.

**The recipe is the correct output.** What is missing is not a library class but documentation confirming the correct wiring pattern and lifecycle placement. That is a README change, not a code change.

**Trade-off acknowledged.** Option B means every consumer writes the same three to five lines without the library enforcing lifecycle placement. If this pattern appeared across many consumer codebases with divergent, incorrect lifecycle handling, that would meet the extraction threshold from CLAUDE.md §2. With zero known consumers today, the pattern does not yet meet that threshold. The extraction decision is open to revisit once real consumer usage is observed.

## Concrete next step

Update `packages/lib/README.md`:

1. In `### websocket`: add a paragraph after the existing API description, under the heading "Bridging push events to OData bindings," showing the `registerAction` plus `requestSideEffects` pattern with V4 and V2 variants and a note on lifecycle placement.
2. In `### odata`: add a one-sentence cross-reference to the websocket section for the push-driven refresh recipe, adjacent to the existing sentence about V4 `requestSideEffects`.

Update `packages/demo-app/README.md`:

3. In `## websocket`: add a "Recipe: bridging push events to OData bindings" subsection after the existing action-router recipe, with EWM scenario framing and a link to the lib README recipe (no snippet until a demo view wires the pattern).

No new source files, no new tests. The README changes are the complete deliverable.
