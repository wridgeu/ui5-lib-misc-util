---
status: implemented
date: 2026-04-21
issue: 56
note: demo-app README hub structure shipped. Subsequent module additions (e.g. scanner) extend the hub naturally without invalidating this spec.
---

# demo-app README as consumer-notes hub

Spec for issue #56. Brainstormed 2026-04-21.

## Motivation

The lib README serves two audiences that keep pulling it in opposite directions:

1. Integrators and contributors who want the API reference, installation modes, TypeScript setup, design rationale, and enum tables.
2. App consumers who want practical recipes: wrapping a Tote in a responsive container, pinning content to a segment corner, which FlexBox renderType to use, how to wire a dispatcher into DialogManager, how to customize an OData message pipeline.

The second category is growing as real usage surfaces gotchas, and stuffing it into the lib README makes navigation worse for the first audience. The demo app already illustrates every consumable pattern; it is just missing the narrative that walks consumers through what the views show.

## Scope decisions

Settled during brainstorming:

- **Shape of the PR.** One PR ships the hub populated for all 9 library surfaces plus every lib-README cross-link. No iterative scaffold-first PR.
- **Section shape.** Each module section opens with a 2-3 sentence blurb (what the module does, what the demo exercises), followed by a named-recipe list. Each recipe has a heading, a 1-2 sentence motivation, a 5-15 LOC snippet lifted verbatim from the demo file, and a link to the file the snippet comes from.
- **WebSocket.** Stub section. The module has no demo view yet (deferred to #70). Section contains a blurb, a pointer to the lib README's existing usage snippet, and a link to #70. Keeps the hub's section set complete without duplicating prose that will need to be rewritten when the demo lands.
- **Lib README migration.** Move only the consumer-tips prose (responsive sizing, wrapping gotchas, styling contracts, pinning recipes). Keep API reference tables, design rationale, quick-starts, and installation in place. Quick-starts stay because they anchor the API reference and are referenced from module-level JSDoc and the extraction guide; moving them would force a larger audit.

## Deliverables

### 1. `packages/demo-app/README.md` (new file)

Top of file:

- Title and one-paragraph scope statement: this is the consumer-notes hub; pair each section with the linked demo view; for API reference and installation see the library README.
- Table of contents linking to each module section.
- A short "running the demo" note: `npm run start`, where the mockserver-backed scenarios live (`MessagingOData`, `ODataPromisifier`).

Per-module section template (repeated for all 10 headers):

````
## {module}

{2-3 sentence blurb: when to reach for it, what the demo exercises}

**Demo view:** [path/to/View.view.xml](...) · [path/to/Controller.ts](...)

### Recipe: {named recipe 1}
{1-2 sentence motivation}
```xml
{5-15 LOC snippet, lifted verbatim from the demo file}
````

See: [link to the source in the demo file]

### Recipe: {named recipe 2}

...

### Known gotchas

- {bullet}
- {bullet}

```

Section order (matches lib README for symmetric cross-linking):

1. `dialog`
2. `messaging`
3. `messageBoxSequencer`
4. `websocket` (stub)
5. `odata`
6. `focus`
7. `gridvis/dynamicgrid`
8. `gridvis/advancedtablar`
9. `gridvis/tablar`
10. `gridvis/tote`

The `gridvis` controls are four separate headers, not one, because their consumer recipes diverge.

### 2. Recipe inventory (first cut)

**dialog** (demo: `Dialog.view.xml` + controller):

- Register a fragment by name against `DialogManager`.
- Open and auto-destroy lifecycle (the `Component.exit()` hook pattern).
- Custom dialog controller subclassing `AbstractDialogController`.
- Gotcha: fragment path convention vs. `fragmentBasePath`.

**messaging** (demo: `Messaging.view.xml`, the sync-API playground):

- `showError` / `showWarning` / `showInfo` / `showSuccess` with `displayMode` routing.
- `confirm` with `actions`, `emphasizedAction`, and index-based `onClose`.
- `addMessage` for persistent entries in the MessageModel.
- Gotcha: consumers resolve i18n themselves; link to the lib README i18n wrapper recipe.

**messageBoxSequencer** (demo: `MessageBoxSequencer.view.xml`):

- Queue multiple MessageBoxes without overlap.
- Recipe: wiring the sequencer into a save-flow that surfaces several warnings.

**websocket** (stub): three-sentence blurb, pointer to the lib README `## websocket` section for API and the existing usage example, pointer to #70 for the pending demo view.

**odata** (demos: `MessagingOData.view.xml` and `ODataPromisifier.view.xml`):

- Happy reads against V2 and V4 via `MessageHandler.attachToModel`.
- 404 envelope handling.
- Batch validation rejection.
- Layer C synthesis (200 with embedded error envelope).
- V2 custom `ODataMessageParser` lifting messages from a non-standard header.
- Custom `dispatcher` routing into a `DialogManager`-owned fragment.
- `ControlMessageProcessor` client-side validation.
- Promisifier: V2 `read` / `read+expand`.
- Promisifier: V2 mutation (`create` / `update` / `remove`).
- Promisifier: V2 `callFunction` with parent-LOCK rejection path.
- Gotcha: V4 does not need the promisifier; the V4 panel is an explainer.

Where recipes overlap (e.g. "Layer C synthesis" and "custom ODataMessageParser" both customize the message pipeline), they merge under a shared heading during the write so the section does not fragment.

**focus** (demo: `Focus.view.xml`):

- Controller-scoped lifecycle (the exception to the component-scoped pattern).
- Programmatic focus management via `FocusHandler`.
- Gotcha: why this one is controller-scoped.

**gridvis/dynamicgrid** (demo: `GridvisDynamicGrid.view.xml`):

- Data-model anchors and placeholder wiring.
- Adaptive Track Redistribution basics from a consumer perspective: what to do to make it work well.
- Gotcha: patterns that break ATR.

**gridvis/advancedtablar** (demo: `GridvisAdvancedTablar.view.xml`):

- Cell sizing contract.
- Placement mode: free vs. fixed.
- Swap mode: single-item vs. multi-item.
- Drag lifecycle events.
- State styling defaults and overrides.

**gridvis/tablar** (demo: `GridvisTablar.view.xml`):

- Quick-start: a Tablar with state-styled cells.
- When to prefer Tablar vs. AdvancedTablar vs. Tote.
- Gotcha: default-renderType wrapper vs. `Bare`.

**gridvis/tote** (demo: `GridvisTote.view.xml`):

- Four-corner fragment pattern (`FlexBox justifyContent="SpaceBetween" + height="100%"` with `alignItems="End"` on the meta row).
- Responsive container sizing: `renderType="Bare"` preferred, plus the `:has()` fallback the library ships.
- Toggle-off selection semantics with MessageToast.
- EWM-flavoured variant with the `header` aggregation override.
- Gotcha: FlexBox `.sapMFlexItem` wrapper killing responsive behavior.

Rough total: ~35 named recipes across 10 sections. Estimated size: 900-1200 lines.

### 3. `packages/lib/README.md` edits

Two edits per module section that has migrated content:

- **Extract consumer-tips prose** (responsive sizing, wrapping gotchas, styling contracts, pinning recipes, the kinds of paragraphs the issue calls out by name for Tote) into the matching `demo-app/README.md` section.
- **Add a callout** at the top of each `## Modules > ### {module}` section, using the format the issue proposes:

```

> API reference below. For consumer recipes (wrapping, sizing, content pinning, styling) see [demo-app README § {module}](../demo-app/README.md#{module}).

```

The list of recipe topics inside the parenthesis is tailored per module rather than copy-pasted.

- For `websocket`, add the callout but note that demo-app § websocket is a stub until #70 lands.

### 4. `CLAUDE.md` addition

New section slotted under "Architectural conventions" (doc structure is a convention). Text:

```

## Documentation split

Two READMEs, two audiences:

- `packages/lib/README.md` - API reference, installation modes, design rationale, enum tables, module-level architecture. Integrators / contributors.
- `packages/demo-app/README.md` - consumer-notes hub: named recipes, snippets lifted from the demo views, wrapping / sizing / responsive gotchas, links to the files they come from. App consumers.

Each section in the demo-app README pairs with a module in the lib README and cross-links in both directions.

Keeping them in sync when you change things:

- Adding a new library module: add a `## Modules > ### {module}` section to `packages/lib/README.md` AND a `## {module}` section to `packages/demo-app/README.md` with a cross-linked callout in both directions. If there is no demo view yet, stub the demo-app section (blurb + pointer to the tracking issue) the same way `websocket` is stubbed.
- Changing a public API that a demo-app README recipe snippet mentions: update the snippet. The demo-app README's rule is that every snippet in it must compile against current code.
- Adding a new demo view or fragment: add a recipe to the matching demo-app README section, and update the "Demo view:" link if the filename changed.
- Consumer-tips prose (wrapping, sizing, responsive, styling-contract gotchas) goes in the demo-app README only. Do not add it to the lib README; the lib README's module sections carry a short callout pointing to demo-app section for recipes.

```

## Out of scope

- Writing recipes for surfaces that have no demo view yet beyond `websocket`. If any other module is missing a demo view at write time, stub it the same way.
- Adding new demo views or fragments as part of this PR. Snippets lift from what already exists.
- Rewriting the lib README's API reference tables, quick-starts, or installation section. Only the consumer-tips paragraphs migrate.
- A docs-generation pipeline. Both READMEs stay hand-authored markdown.

## Risks

- **Drift.** Two READMEs referencing overlapping topics can drift over time. The CLAUDE.md rule is the primary mitigation; a second mitigation is that every demo-app README snippet points at a concrete file in the demo app, so a snippet that no longer matches the file is a reviewable inconsistency.
- **Section bloat.** A 1000+ line README is hard to navigate. The TOC at the top and the per-section "Demo view:" link give readers two fast paths to the content they want.
- **Snippet staleness.** Snippets are lifted verbatim from demo files. If a demo file is refactored, the snippets need to be updated. The CLAUDE.md rule names this explicitly.

## Verification

- `npm run check` passes (no TS code changes, but CI rebuilds touch the repo).
- Every snippet in the demo-app README can be grep-located in the demo app (the writing step uses `Grep` to verify, then inserts).
- Every lib README callout resolves to a real anchor in the demo-app README, and vice versa. Manual check.
```
