# `ui5/misc/util/event/addEventDelegateOnce`

Source: [`packages/lib/src/event/addEventDelegateOnce.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/event/addEventDelegateOnce.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/event/addEventDelegateOnce)

```ts
import addEventDelegateOnce, {
	type ControlDelegateMethod,
	type DelegateHandler,
	type ElementDelegateMethod
} from "ui5/misc/util/event/addEventDelegateOnce";
```

#### `addEventDelegateOnce` (function, default export, @since 0.1.0)

Call a handler once on the original element. For example, use `onAfterRendering` for a control's next render or `onsapenter` for the next Enter keypress. Each registration detaches before the callback runs. Events on clones leave the original registration pending. For UI5 control events such as `press` or `change`, use `attachEventOnce`.

Signature: `addEventDelegateOnce<T extends Control>(element: T, method: ControlDelegateMethod, callback: DelegateHandler<T>): () => void`; `addEventDelegateOnce<T extends Element>(element: T, method: ElementDelegateMethod, callback: DelegateHandler<T>): () => void`

- `element`: Original UI5 element. Rendering hooks require a Control.
- `method`: Delegate method name, including the `on` prefix.
- `callback`: Receives the UI5 event with the original element as this.
- Returns: A cancel function that is safe to call more than once.
- Throws: TypeError for unsupported methods, delegate proxies, destroyed targets or invalid callbacks.

#### `ControlDelegateMethod` (type, named export, type-only import, @since 0.1.0)

Controls also receive rendering hooks.

Values: `onAfterRendering`, `onBeforeRendering`, `onThemeChanged`, `onchange`, `onclick`, `oncontextmenu`, `oncut`, `ondblclick`, `ondragend`, `ondragenter`, `ondragleave`, `ondragover`, `ondragstart`, `ondrop`, `onfocusin`, `onfocusout`, `oninput`, `onkeydown`, `onkeypress`, `onkeyup`, `onmousedown`, `onmouseout`, `onmouseover`, `onmouseup`, `onpaste`, `onsapbackspace`, `onsapdelete`, `onsapdown`, `onsapend`, `onsapenter`, `onsapescape`, `onsaphome`, `onsapleft`, `onsapright`, `onsapspace`, `onsaptabnext`, `onsaptabprevious`, `onsapup`, `ontap`, `ontouchcancel`, `ontouchend`, `ontouchmove`, `ontouchstart`

#### `DelegateHandler<T extends Element>` (type, named export, type-only import, @since 0.1.0)

A delegate callback bound to the original element.

```ts
type DelegateHandler<T extends Element> = (this: T, event: jQuery.Event) => void;
```

#### `ElementDelegateMethod` (type, named export, type-only import, @since 0.1.0)

Browser events, UI5 keyboard shortcuts and theme changes on elements.

Values: `onThemeChanged`, `onchange`, `onclick`, `oncontextmenu`, `oncut`, `ondblclick`, `ondragend`, `ondragenter`, `ondragleave`, `ondragover`, `ondragstart`, `ondrop`, `onfocusin`, `onfocusout`, `oninput`, `onkeydown`, `onkeypress`, `onkeyup`, `onmousedown`, `onmouseout`, `onmouseover`, `onmouseup`, `onpaste`, `onsapbackspace`, `onsapdelete`, `onsapdown`, `onsapend`, `onsapenter`, `onsapescape`, `onsaphome`, `onsapleft`, `onsapright`, `onsapspace`, `onsaptabnext`, `onsaptabprevious`, `onsapup`, `ontap`, `ontouchcancel`, `ontouchend`, `ontouchmove`, `ontouchstart`
