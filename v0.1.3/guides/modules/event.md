# One-shot event delegates

Use `addEventDelegateOnce` to run a callback the next time a UI5 element receives a delegate event. For example, select the contents of an input after its next render.

```ts
import Controller from "sap/ui/core/mvc/Controller";
import type Input from "sap/m/Input";
import addEventDelegateOnce from "ui5/misc/util/event/addEventDelegateOnce";

export default class Editor extends Controller {
	private cancelSelection?: () => void;

	selectAfterRender(input: Input): void {
		this.cancelSelection?.();
		this.cancelSelection = addEventDelegateOnce(input, "onAfterRendering", function () {
			this.selectText(0, this.getValue().length);
		});
	}

	onExit(): void {
		this.cancelSelection?.();
	}
}
```

Registering a delegate does not trigger a render. If the input never renders, the request stays pending until you cancel it or destroy the input. Calling the cancel function multiple times is safe.

## Choose the right event

| Goal                                  | API                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------- |
| Run before or after a control renders | `addEventDelegateOnce(input, "onBeforeRendering", handler)` or `"onAfterRendering"` |
| Handle the next Enter key             | `addEventDelegateOnce(input, "onsapenter", handler)`                                |
| Observe a browser event               | `addEventDelegateOnce(input, "onkeydown", handler)` or `"onchange"`                 |
| Listen for a UI5 control event        | `input.attachEventOnce("change", handler)`                                          |

TypeScript suggests supported method names. Wrappers can import the types `ControlDelegateMethod`, `ElementDelegateMethod` and `DelegateHandler<T>` from the same module.

Each registration detaches before invoking its callback, so even a nested event cannot run it twice. A regular function receives the registered element as `this` and the UI5 event as its argument. Browser events can bubble from a child. Cloning a template leaves its callback with the original element.

## Target restrictions

Rendering hooks require a `sap.ui.core.Control`. The helper rejects semantic proxies in `sap.m` and `sap.f` and legacy `sap.m.MenuItem` instances derived from `sap.ui.core.Item`. These forward delegates to another element, so a clone could consume the original request. Menu items that extend `Control` work normally.

An unsupported method, incompatible or destroyed target, or non-function callback throws `TypeError` during registration. For focus that depends on a parent finishing its render, use [FocusHandler](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/focus.md#one-shot-delegates-and-cloned-controls).
