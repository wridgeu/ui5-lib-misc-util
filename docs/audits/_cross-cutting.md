---
status: completed
date: 2026-04-29
shipped_in: PR#86
---

# Cross-cutting summary: ecosystem audit

**Branch:** `audit/ecosystem-dx`, commit range `2c6b032..HEAD` against `main`.
**Date:** 2026-04-29.
**Intent:** synthesise what the per-module audits collectively reveal about the library, the patterns that recurred, and what stayed clean. Per-module detail lives in the sibling files in this directory.

## Findings shipped, grouped

Lifecycle (Component / FLP teardown):

- [`odata`](./odata.md) F2: `destroy()` now removes the wrapper-appended deferred-group from the wrapped V2 model, so FLP app-restart leaves the underlying `ODataModel` in its pre-wrap shape. Commit `db20231`.
- [`messageBoxSequencer`](./messageBoxSequencer.md) F1: `handleMessage` short-circuits on `_destroyed` so a late caller does not pop a `MessageBox` from a torn-down sequencer. Commit `66dc3ea`.
- [`messageBoxSequencer`](./messageBoxSequencer.md) F2: `destroy` closes the in-flight dialog before nulling the reference, so an FLP app close no longer strands the dialog on the next app's UI. Commit `66dc3ea`.
- [`dialog`](./dialog.md) F1: `DialogProvider.open()` checks a synchronous `_destroyed` flag after every `await` (`Lib.load`, `Controller.create`, `Fragment.load`, both `controller.onData` calls); a destroyed provider tears down the freshly loaded fragment instead of opening it. Commit `ccc3f7b`.
- [`websocket`](./websocket.md) F1: `close()` detaches the abandoned socket's service-owned listeners synchronously and emits the synthetic `close({ code: undefined })` itself, so a close-then-`setupConnection` does not let the old socket's late close-event corrupt the new connection's retry state. Commits `a77be30`, `fb30b21`.
- [`messaging`](./messaging.md) F1: dedupe keys are tracked by the original `Message` instance via `WeakMap`, so cleanup never re-runs a consumer-supplied `transform` (purity and side-effect freedom of `transform` are no longer load-bearing). Commit `798250a`.

DX paper-cuts (consumer-facing JSDoc / README / casts):

- [`odata`](./odata.md) F3: dropped `as any` casts on every callback-style method; `@openui5/types` accepts the callback options as-is. Commit `db20231`.
- [`odata`](./odata.md) F4: `read<T>` JSDoc explains the V2 entity-set vs single-entity response shape; the README example was fixed (the published `read<Product[]>("/Products")` shape was wrong). Commit `db20231`.
- [`odata`](./odata.md) F5: class JSDoc and the lib README state that V4 consumers do not need this wrapper. Commit `db20231`.
- [`gridvis/advancedtablar`](./gridvis-advancedtablar.md) F1: JSDoc on `AdvancedTablarItem.content` records the renderer's precedence over `title`/`subtitle` and the consumer's responsibility for sizing custom content. Commit `942065b`; gen interface refreshed in `7e6232d`.
- [`gridvis/tablar`](./gridvis-tablar.md) F1: same JSDoc fix on the sibling `TablarItem.content`. Commit `bc06953`; gen interface refreshed branch-wide in `dded6d6`.
- [`gridvis/dynamicgrid`](./gridvis-dynamicgrid.md) F1: lib README dropped a non-existent `ariaLabel` row, retyped `ariaLabelledBy` as an association (matching `AdvancedTablar` and `Tablar`), and rewrote the accessibility bullet around `tooltip` + `ariaLabelledBy`. Commit `f3b4b59`.
- [`gridvis/tote`](./gridvis-tote.md) F1: lib README replaced a `ToteFocusDelegate` reference (no such symbol exists) with the shared `NoNavigationItemDelegate` and cross-linked the AdvancedTablar / Tablar siblings. Commit `c4e1df1`; audit recorded in `655e68b`.

V4 fitness (binding pressure + reference demo):

- [`gridvis/advancedtablar`](./gridvis-advancedtablar.md) F2: V4 EWM mockserver service (`Warehouse`, `StorageBin`, `HandlingUnit`, `HUItem`, `Product`) and a V4-bound `AdvancedTablar` demo view exercise one-way reads, `TwoWay` writeback on position properties via PATCH, and a `dropRequested` veto. Commit `26b3427`.

Hygiene:

- Branch-wide regeneration of every gridvis `*.gen.d.ts` interface against the current `@ui5/ts-interface-generator` so the gen drift the AdvancedTablar audit surfaced did not silently accrue across siblings. Commits `dded6d6` and the `69598a1` revert that removed an inadvertent hand-edit to `TablarItem.gen.d.ts`.

## Patterns

**Pending-async work after `destroy`** showed up across [`dialog`](./dialog.md) (F1, in-flight `Fragment.load`), [`messageBoxSequencer`](./messageBoxSequencer.md) (F2, in-flight dialog stranded), and [`websocket`](./websocket.md) (F1, abandoned socket's events corrupting the new connection). The same shape every time: a synchronous `_destroyed` flag set first thing in `destroy`, checked after every `await` (or used to short-circuit late callbacks), with explicit cleanup of any resource in hand at the trip point. The sibling [`messaging`](./messaging.md) and [`focus`](./focus.md) modules were already clean against this anchor, which is what made the recurrence in dialog, messageBoxSequencer, and websocket so easy to spot once one fix landed.

**Listener-detach hygiene on async error paths** is the websocket-specific manifestation: the resource being abandoned (the old socket) is what owns the listeners, and the abandonment must include synchronous detach, not "fire and forget and trust the close event". The dialog F1 fix is the same idea applied to a different resource (a freshly loaded `Fragment`).

**Generated interfaces are the de facto UI5/TS standard** for the gridvis controls. Every gridvis sibling's audit produced (or rejected) a gen-drift question; the branch-wide regen and the revert of an inadvertent hand-edit consolidate the policy that the source JSDoc + metadata is the only place to write, and the `*.gen.d.ts` files follow.

**JSDoc paper-cuts on aggregations whose renderer applies implicit precedence rules.** Both [`gridvis/advancedtablar`](./gridvis-advancedtablar.md) and [`gridvis/tablar`](./gridvis-tablar.md) had a `content` aggregation that overrides the default `title`/`subtitle` render path when non-empty, and neither documented it; consumers had to read the renderer to learn the rule. The Tote analogue (`segments`) does not carry a precedence rule, so it stayed clean by inspection.

**Documentation drift in the lib README** showed up across the lib README in different shapes: [`odata`](./odata.md) (a wrong type parameter in the `read` example), [`gridvis/dynamicgrid`](./gridvis-dynamicgrid.md) (a property that does not exist and an association mistyped as a property), [`gridvis/tote`](./gridvis-tote.md) (a delegate referenced by a name that has never existed in the source). Source was correct in every case; only the published reference drifted.

**Module-level `const logger` / `LOG_COMPONENT` / `SEVERITY_ORDER` declarations** were a candidate finding that surfaced repeatedly and was rejected every time: `Log.getLogger(name)` returns a stable handle keyed in UI5's logger registry, immutable string constants are by definition safe to share across instances, and the project memory rule on module-level state is about mutable data, not constants. Logging the rejection consistently across audits is the value, not the rejection itself.

## What audits did not find

Module-level mutable state surviving FLP app-restart was the lens-4 anchor that recurred most across the candidate-finding stage and never yielded a real fix. Every module currently keeps its mutable state on per-instance fields; the FLP-restart anchor is structurally clean. [`focus`](./focus.md) and [`scanner`](./scanner.md) shipped audit files with zero findings entirely (focus passed lens 4 alone with no candidates upgraded; scanner passed lenses 1, 4, and 5). The shared `NoNavigationItemDelegate` hoist that predates the audit branch (commit `dfb7ae8` on `main`) put the gridvis siblings on a single delegate implementation; that pre-existing consolidation is what made the parity findings on [`gridvis/tablar`](./gridvis-tablar.md), [`gridvis/dynamicgrid`](./gridvis-dynamicgrid.md), and [`gridvis/tote`](./gridvis-tote.md) reduce to JSDoc / README work rather than control-internal fixes.

## V4 EWM coverage

The framework spec carved the V4 demo coverage at the gridvis-family level rather than per-control: the AdvancedTablar control round-trips against the EWM V4 mockserver and the rest of the gridvis family inherits fitness. [`gridvis/advancedtablar`](./gridvis-advancedtablar.md) binds `HandlingUnit` to `items` with `TwoWay` writeback on `column` / `row` / `columnSpan` / `rowSpan`, drag commits PATCH back through V4, and `dropRequested` blocks drops onto locked HUs. [`gridvis/tablar`](./gridvis-tablar.md), [`gridvis/dynamicgrid`](./gridvis-dynamicgrid.md), and [`gridvis/tote`](./gridvis-tote.md) inherit that coverage because their binding contracts are strict subsets (Tablar: AdvancedTablar minus rotation and resize) or are one-way at the control level (DynamicGrid: no internal writeback path; Tote: only `selectedKey` round-trips). The non-gridvis modules are V4-irrelevant: [`odata`](./odata.md) is V2-only by design and the wrapper's class JSDoc says so, [`messaging`](./messaging.md) is OData-agnostic (consumes `MessageProcessor`), [`dialog`](./dialog.md), [`messageBoxSequencer`](./messageBoxSequencer.md), [`focus`](./focus.md), [`websocket`](./websocket.md), and [`scanner`](./scanner.md) do not bind OData at all.

## Open follow-ups

Manual smoke on the V4 `AdvancedTablar` demo view (drag a non-locked HU, observe the PATCH against `/HandlingUnit('1710','HU-1000001')` and the round-trip log entry; drop onto the locked HU's slot, observe the `dropRequested` veto and the BLOCKED log entry) is deferred to the branch-level merge gate. V2 demo-view regression (everything outside the new V4 view) is deferred to the same gate. Per-module audit files individually flag the same deferral for their demo views; consolidating it here so the merge gate has a single checklist.

Application-level WebSocket heartbeat ([`websocket`](./websocket.md) F4) was rejected on the merits: RFC 6455 PING/PONG covers transport-level liveness, PCP v1.0 mandates no application-level keepalive, and consumers who need application-level keepalives round-trip a `PING`/`PONG` action over `send` + `attachMessage`. `document.visibilitychange` integration ([`websocket`](./websocket.md) F5) was rejected on the merits: keeping the socket open across hide/show is the right default for a push channel, and consumers who want pause-on-hide wire it on top of the public API. No audit-bar action.
