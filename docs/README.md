# Documentation

Documentation for `ui5-lib-misc-util` (`ui5.misc.util`), organized by reader task. You can also browse the interactive UI5 SDK site at **[wridgeu.github.io/ui5-lib-misc-util](https://wridgeu.github.io/ui5-lib-misc-util/)**:

- **Evaluating or installing:** [Getting Started](#getting-started)
- **Fixing an error:** [Troubleshooting](getting-started/troubleshooting.md)
- **Building a screen:** [Recipes & Patterns](#recipes--patterns)
- **Looking up APIs or contracts:** [Utility Modules](#utility-modules-api-reference) and [Spatial Controls (`spatial/*`)](#spatial-controls-api-reference)
- **Reading internals or contributing:** [Architecture & Internals](#architecture--internals)

---

## Getting Started

| Document                                                              | Audience                    | What it covers                                                                                                        |
| :-------------------------------------------------------------------- | :-------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| [Installation & TypeScript](getting-started/installation.md)          | App developers, integrators | All 3 UI5 consumption modes, `manifest.json`, TypeScript `types`, OpenUI5 1.120-1.126 support                         |
| [Validation, Typing & Scope](getting-started/boundaries-and-scope.md) | App architects, evaluators  | Standard Schema validation (Zod, Valibot, ArkType), `odata2ts` typing, out-of-scope features (GS1, 409 locks)         |
| [Extraction Guide](getting-started/extraction-guide.md)               | Standalone extractors       | 4 extraction paths (ES module, TS source, UI5 library, manual) and the UI5 API compatibility table (Since 1.56-1.123) |
| [Troubleshooting](getting-started/troubleshooting.md)                 | App developers              | Symptom-first index of UI5, OData and scanner gotchas, linked to the page that explains each fix                      |

---

## Recipes & Patterns

Working snippets lifted from [`packages/demo-app`](../packages/demo-app/README.md), consumer gotchas, and cross-cutting design write-ups.

| Document                                                                   | What it covers                                                                                            |
| :------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- |
| [Recipes Index](recipes/README.md)                                         | One recipe guide per utility module and `spatial` control, linked back to the demo app                    |
| [Derived Action State](patterns/derived-action-state.md)                   | Pattern behind `actions`: pure rules, derived read-only view model, single `execute()` entry point        |
| [State Libraries & UI5 Comparison](patterns/state-libraries-comparison.md) | Comparing `ActionState` with MobX, Redux Toolkit, Zustand, XState, TanStack Query, and built-in UI5 tools |

---

## Utility Modules (API Reference)

Each utility module below has zero cross-module imports. You can consume it from the library or [extract it standalone](getting-started/extraction-guide.md).

| Module                | API Reference                                                                 | Recipes                                     | Summary                                                                                                                            |
| :-------------------- | :---------------------------------------------------------------------------- | :------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------- |
| `dialog`              | [API](modules/dialog.md)                                                      | [Recipes](recipes/dialog.md)                | Component-scoped `Dialog` / `Popover` / `ResponsivePopover` lifecycle, caching, deferred events, inline content mode               |
| `messaging`           | [API](modules/messaging.md)                                                   | [Recipes](recipes/messaging.md)             | `Toast` / `Box` / `Popover` facade, HTTP categorization, OData V2/V4 `MessageProcessor` routing                                    |
| `messageBoxSequencer` | [API](modules/message-box-sequencer.md)                                       | [Recipes](recipes/message-box-sequencer.md) | FIFO queue around `sap.m.MessageBox`                                                                                               |
| `websocket`           | [API](modules/websocket.md)                                                   | [Recipes](recipes/websocket.md)             | Layered WebSocket transport (`WebSocketService`, exponential-backoff reconnection, PCP headers) and opt-in `WebSocketActionRouter` |
| `odata`               | [API](modules/odata.md)                                                       | [Recipes](recipes/odata.md)                 | `ODataV2ModelPromisifier` and `ODataV4ModelHelper` with optional Standard Schema `parse` validation                                |
| `event`               | [One-shot delegates](modules/focus.md#one-shot-delegates-and-cloned-controls) | —                                           | Cancellable rendering, browser and keyboard delegates                                                                              |
| `focus`               | [API](modules/focus.md)                                                       | [Recipes](recipes/focus.md)                 | Controller-scoped focus queueing, post-render deferral, and explicit delay                                                         |
| `actions`             | [API](modules/actions.md)                                                     | [Recipes](recipes/actions.md)               | Derived action availability (`ActionState`), optional process `StateMachine`, and `ConfirmAction` (Slide/Hold)                     |
| `scanner`             | [API](modules/scanner.md)                                                     | [Recipes](recipes/scanner.md)               | `ScannerInput` (`sap.m.InputBase` subclass) and composable parser utilities                                                        |
| `barcode`             | [API](modules/barcode.md)                                                     | [Recipes](recipes/barcode.md)               | Headless `BarcodeGenerator` (SVG, Base64 PNG, Canvas, Blob), pluggable `BarcodeEncoder` / `BwipJsEncoder`, and `Barcode` control   |
| `feedback`            | [API](modules/feedback.md)                                                    | [Recipes](recipes/feedback.md)              | Headless Web Audio API operator feedback (`AudioFeedback`) with synthesized warehouse earcons, `ToneStep[]`, and `AudioBuffer`     |

---

## Spatial Controls (API Reference)

Start with [**Choosing a spatial control**](controls/README.md) for the comparison matrix and warehouse vocabulary mapping.

| Document                                              | Recipes                                                                             | Summary                                                                                                                                        |
| :---------------------------------------------------- | :---------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| [Choosing a Control & Vocabulary](controls/README.md) | -                                                                                   | Decision matrix and EWM/warehouse terminology mapping across all spatial controls                                                              |
| [Shared Contracts](controls/contracts.md)             | -                                                                                   | Shared enums, placement contract, state styling, data validation, binding hazards, OData V4 field mapping                                      |
| [`CellGrid`](controls/cellgrid.md)                    | [Recipes](recipes/gridvis-cellgrid.md)                                              | CSS-Grid with spans, rotation (0/90/180/270), DnD, swap-displacement, `NearestFit`, nesting, resize                                            |
| [`BasicCellGrid`](controls/basiccellgrid.md)          | [Recipes](recipes/gridvis-basiccellgrid.md)                                         | Baseline CSS-Grid + DnD without rotation, nesting, or resize                                                                                   |
| [`CompartmentGrid`](controls/compartmentgrid.md)      | [Recipes](recipes/gridvis-compartmentgrid.md)                                       | Multi-compartment handling units (totes, divided bins) with `startCorner` and click/programmatic selection                                     |
| [`DynamicGrid`](controls/dynamicgrid.md)              | [Recipes](recipes/gridvis-dynamicgrid.md)                                           | Backend-emitted grid topology with Adaptive Track Redistribution (ATR) via `GridEngine`                                                        |
| [`spatial/stack` Guide](controls/stackvis.md)         | [Recipes](recipes/stackvis.md) · [Customization](recipes/stackvis-customization.md) | `StackViewBase`, `StackIsoView`, `StackElevationView`, `StackLayerView`, and `StackItem` with synced bindings and custom carrier & shape hooks |

---

## Architecture & Internals

Technical documentation for contributors, maintainers, and integrators extending or extracting internals.

| Document                                                                         | What it covers                                                                                                                        |
| :------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| [`GridEngine` (ATR Layout Engine)](architecture/grid-engine.md)                  | 3-phase Adaptive Track Redistribution pipeline, visual examples A-H, `Uint8Array` bitmask, spanning rigidity, fuzz & mutation testing |
| [`CellGrid` Mechanics & Helpers](architecture/cellgrid-mechanics.md)             | Coordinate rotation math, `NearestFit` & `DisplacementPlacement`, recursive nesting frames, helper module exports                     |
| [`spatial/stack` Projection & Painter's Order](architecture/stack-projection.md) | World coordinates, 4-way orientation math, 30° isometric projection, Kahn's topological painter's order, occlusion-aware labels       |
| [Messaging V2/V4 Pipeline](architecture/messaging-pipeline.md)                   | OData V2 vs V4 `MessageProcessor` layers (A/B/C), HTTP categorization, model attachment, teardown                                     |
| [UI5 Library Conventions](architecture/ui5-library-conventions.md)               | String enums vs numeric `Rotation`, `.gen.d.ts` interface generation, Horizon theme CSS & `--sap*` tokens, lifecycles                 |

---

## Historical Archive

Completed design specs, implementation plans, and module audits live in [`docs/archive/`](archive/README.md). They are historical records, not current API documentation.
