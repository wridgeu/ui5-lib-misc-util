/**
 * UI5's `isMarked` / `setMarked` on `jQuery.Event`. `sap/ui/events/jquery/EventExtension.js`
 * marks them as a private extension and `@openui5/types` omits them, but sap.m controls mark
 * the taps they handle and sap.m containers skip marked ones. No public equivalent exists,
 * so the grids read and set the same mark to interoperate with them.
 *
 * @private Kept in declarations for the UI5 event handler signatures.
 */
export type MarkedEvent = {
	/** Checks whether a child handler already claimed the event under the given key. */
	isMarked?(key?: string): boolean;
	/** Marks the event as handled so cooperating parent controls can skip it. */
	setMarked?(key?: string): void;
};

/**
 * Mark every owned keydown for cooperating parents, but activate only on the first.
 * @internal
 */
export function markAndCheckRepeat(event: MarkedEvent, key: KeyboardEvent | undefined): boolean {
	event.setMarked?.();
	return key?.repeat === true;
}

/** @internal */
interface KeyedDomItem {
	getKey(): string;
	getDomRef(): Element | null;
}

/**
 * Toggles the `--selected` modifier class and `aria-current="true"` in place
 * when a grid control's `selectedKey` changes without re-rendering.
 *
 * @internal
 */
export function syncSelectedKeyDom(
	items: readonly KeyedDomItem[],
	previousKey: string,
	nextKey: string,
	selectedClass: string,
): void {
	if (previousKey) {
		for (const item of items) {
			if (item.getKey() !== previousKey) continue;
			const el = item.getDomRef();
			if (!el) continue;
			el.classList.remove(selectedClass);
			el.removeAttribute("aria-current");
		}
	}
	if (nextKey) {
		for (const item of items) {
			if (item.getKey() !== nextKey) continue;
			const el = item.getDomRef();
			if (!el) continue;
			el.classList.add(selectedClass);
			el.setAttribute("aria-current", "true");
		}
	}
}

/**
 * Parsed CSS Grid layout geometry for pixel-to-cell mapping.
 *
 * Shared between `CellGrid` and `BasicCellGrid` so both controls agree on
 * border-plus-padding content-box insets and RTL direction detection.
 *
 * @internal
 */
export interface GridTrackGeometry {
	columnTracks: number[];
	rowTracks: number[];
	columnGap: number;
	rowGap: number;
	/** Distance from the border-box edge to the content box, where track 0 starts. */
	insetLeft: number;
	insetRight: number;
	insetTop: number;
	/** Whether the element's resolved CSS direction is right-to-left. */
	rtl: boolean;
}

/** @internal */
const EMPTY_GEOMETRY: GridTrackGeometry = {
	columnTracks: [],
	rowTracks: [],
	columnGap: 0,
	rowGap: 0,
	insetLeft: 0,
	insetRight: 0,
	insetTop: 0,
	rtl: false,
};

/** @internal */
function parseTracks(raw: string): number[] {
	return raw
		.split(/\s+/)
		.filter(Boolean)
		.map((token) => Number.parseFloat(token))
		.filter((n) => Number.isFinite(n));
}

/** @internal */
function parsePx(raw: string): number {
	const n = Number.parseFloat(raw);
	return Number.isFinite(n) ? n : 0;
}

/**
 * Reads the grid's track pixel sizes, gaps, content-box insets (border +
 * padding), and direction in a single `getComputedStyle` pass.
 *
 * @internal
 */
export function readGridGeometry(domRef: Element | null): GridTrackGeometry {
	if (!domRef) return { ...EMPTY_GEOMETRY };
	const cs = window.getComputedStyle(domRef);
	return {
		columnTracks: parseTracks(cs.gridTemplateColumns),
		rowTracks: parseTracks(cs.gridTemplateRows),
		columnGap: parsePx(cs.columnGap),
		rowGap: parsePx(cs.rowGap),
		// `getBoundingClientRect` is the border box; `gridTemplate*` sizes
		// are content box. Including both border and padding keeps inner
		// frames and bordered grids aligned with track 0.
		insetLeft: parsePx(cs.borderLeftWidth) + parsePx(cs.paddingLeft),
		insetRight: parsePx(cs.borderRightWidth) + parsePx(cs.paddingRight),
		insetTop: parsePx(cs.borderTopWidth) + parsePx(cs.paddingTop),
		rtl: cs.direction === "rtl",
	};
}

/**
 * Converts a viewport `clientX` coordinate to the inline-start offset along
 * the column tracks. CSS Grid places column 1 at the right edge in RTL, so
 * the offset is measured from the right content edge there.
 *
 * @internal
 */
export function toGridX(clientX: number, rect: DOMRect, geom: GridTrackGeometry): number {
	return geom.rtl ? rect.right - geom.insetRight - clientX : clientX - rect.left - geom.insetLeft;
}

/**
 * Updates roving `tabindex` across a group of focusable elements so only
 * `activeElement` is in the Tab order (`"0"`) and all siblings receive `"-1"`.
 *
 * @internal
 */
export function applyRovingTabIndex(
	elements: Iterable<Element>,
	activeElement: Element | null,
): void {
	for (const el of elements) {
		const value = el === activeElement ? "0" : "-1";
		if (el.getAttribute("tabindex") !== value) {
			el.setAttribute("tabindex", value);
		}
	}
}
