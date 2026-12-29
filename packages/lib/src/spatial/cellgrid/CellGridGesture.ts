/** @file Exclusive input modes and their live data for CellGrid. @internal */
import type DropAction from "../DropAction";
import type CellGridItem from "./CellGridItem";
import type Rotation from "./Rotation";

/** @internal */
export interface PointerResizeState {
	item: CellGridItem;
	startCol: number;
	startRow: number;
	startColSpan: number;
	startRowSpan: number;
	anchorRect: DOMRect;
	cellSize: { width: number; height: number };
	axesSwapped: boolean;
	rtl: boolean;
	lastPreviewKey: string | undefined;
	proposal: { columnSpan: number; rowSpan: number } | undefined;
	grip: HTMLElement;
	pointerId: number;
	abort: AbortController;
}

/** @internal */
export interface KeyboardResizeState {
	item: CellGridItem;
	proposedColSpan: number;
	proposedRowSpan: number;
}

export interface KeyboardDragState {
	draggedItem: CellGridItem;
	targetParent: CellGridItem | null;
	indicatorCol: number;
	indicatorRow: number;
	indicatorAction: DropAction;
	tentativeRotation: Rotation;
}

/** Only one gesture can own the indicator and handle Escape at a time. */
export type CellGridGesture =
	| { kind: "idle" }
	| { kind: "tapMove"; item: CellGridItem }
	| { kind: "keyboardDrag"; state: KeyboardDragState }
	| { kind: "keyboardResize"; state: KeyboardResizeState }
	| { kind: "pointerResize"; state: PointerResizeState };
