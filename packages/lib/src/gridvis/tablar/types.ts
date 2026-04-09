import type Event from "sap/ui/base/Event";
import type Tablar from "./Tablar";
import type TablarItem from "./TablarItem";

/**
 * Minimal typed interface for UI5 pseudo events (ontap, onsapenter, etc.)
 * dispatched by the UI5 framework to control event handlers.
 */
export interface UI5PseudoEvent {
	readonly target: EventTarget | null;
	readonly originalEvent?: MouseEvent | TouchEvent | PointerEvent | KeyboardEvent;
	readonly clientX?: number;
	readonly clientY?: number;
	preventDefault(): void;
}

/**
 * Rotation values for the Tablar grid (degrees).
 */
export enum Rotation {
	/** No rotation (0 degrees) */
	None = 0,
	/** Quarter turn clockwise (90 degrees) */
	Quarter = 90,
	/** Half turn (180 degrees) */
	Half = 180,
	/** Three-quarter turn clockwise (270 degrees) */
	ThreeQuarter = 270,
}

/**
 * Result of a drag-and-drop operation on the Tablar.
 */
export interface TablarDragResult {
	/** Whether the drop was successful */
	success: boolean;
	/** Human-readable reason */
	reason: string;
}

/**
 * Simplified item representation for grid calculations (no UI5 dependency).
 */
export interface GridItem {
	key: string;
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
}

// -- Typed events following UI5 convention: Control$EventParameters + Control$Event --

export interface Tablar$PressEventParameters {
	/** 1-based logical column */
	column?: number;
	/** 1-based logical row */
	row?: number;
	/** The TablarItem at this position, or null if empty */
	item?: TablarItem | null;
	/** The native browser event */
	browserEvent?: globalThis.Event;
}

export type Tablar$PressEvent = Event<Tablar$PressEventParameters, Tablar>;

export interface Tablar$DropRequestedEventParameters {
	/** The item being dragged */
	dragged?: TablarItem;
	/** Target 1-based column */
	targetColumn?: number;
	/** Target 1-based row */
	targetRow?: number;
	/** Items occupying the target area */
	occupyingItems?: TablarItem[];
	/** The intended action */
	action?: "move" | "swap" | "blocked";
	/** The native browser event */
	browserEvent?: DragEvent;
}

export type Tablar$DropRequestedEvent = Event<Tablar$DropRequestedEventParameters, Tablar>;

export interface Tablar$DropEventParameters {
	/** The item that was dragged */
	dragged?: TablarItem;
	/** Original 1-based column before the drop */
	sourceColumn?: number;
	/** Original 1-based row before the drop */
	sourceRow?: number;
	/** Target 1-based column */
	targetColumn?: number;
	/** Target 1-based row */
	targetRow?: number;
	/** Items that occupied the target area */
	occupyingItems?: TablarItem[];
	/** The outcome of the drop */
	result?: TablarDragResult;
	/** The native browser event */
	browserEvent?: DragEvent;
}

export type Tablar$DropEvent = Event<Tablar$DropEventParameters, Tablar>;

export interface Tablar$RotateRequestedEventParameters {
	/** The item being rotated */
	item?: TablarItem;
	/** Rotation before the change */
	oldRotation?: number;
	/** Requested new rotation */
	newRotation?: number;
	/** The native browser event */
	browserEvent?: globalThis.Event;
}

export type Tablar$RotateRequestedEvent = Event<Tablar$RotateRequestedEventParameters, Tablar>;
