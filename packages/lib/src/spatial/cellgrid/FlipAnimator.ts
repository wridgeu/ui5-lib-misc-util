/**
 * @file CellGrid swap animation delegate.
 * @internal
 */
import BaseObject from "sap/ui/base/Object";
import ControlBehavior from "sap/ui/core/ControlBehavior";
import type CellGridItem from "./CellGridItem";

const SWAP_ANIMATION_DURATION_MS = 200;
const SWAP_ANIMATION_EASING = "ease-out";

/**
 * Identifier used to tag the swap-displacement animation so back-to-back
 * swaps can find and cancel the prior in-flight animation on a given item
 * via `dom.getAnimations()`. Exported for tests; not part of the public API.
 *
 * @internal
 */
export const SWAP_ANIMATION_ID = "ui5-misc-util-cellgrid-swap";

const REDUCED_MOTION_MEDIA = window.matchMedia("(prefers-reduced-motion: reduce)");

/**
 * UI5 event delegate managing FLIP (First-Last-Invert-Play) swap animations
 * for displaced `CellGridItem` cells using the Web Animations API.
 *
 * Attached to `CellGrid` via `addEventDelegate(delegate, delegate)`: UI5
 * invokes `onAfterRendering()` automatically after every render, batching DOM
 * work into three passes (cancel prior animations → read all resting rects →
 * start all animations) to avoid layout thrashing under `swapMode="Multi"`.
 *
 * @internal
 */
export class FlipAnimator extends BaseObject {
	readonly canSkipRendering = true;

	private _getItems: (() => CellGridItem[]) | null;
	private _pending: Map<CellGridItem, DOMRect> | undefined;

	constructor(getItems: () => CellGridItem[]) {
		super();
		this._getItems = getItems;
		this._pending = undefined;
	}

	/**
	 * Returns false when animation should be suppressed: UI5 animation mode is
	 * `none`/`minimal` or `prefers-reduced-motion: reduce` is active.
	 */
	shouldAnimate(): boolean {
		const mode = ControlBehavior.getAnimationMode();
		if (mode === "none" || mode === "minimal") return false;
		return !REDUCED_MOTION_MEDIA.matches;
	}

	/**
	 * Stash the current bounding rect of each item so the next render can
	 * compute a FLIP delta.
	 */
	capture(items: CellGridItem[]): void {
		const map = new Map<CellGridItem, DOMRect>();
		for (const item of items) {
			const dom = item.getDomRef();
			if (dom) map.set(item, dom.getBoundingClientRect());
		}
		if (map.size > 0) this._pending = map;
	}

	/** Discards any captured positions that have not yet played. */
	clear(): void {
		this._pending = undefined;
	}

	/**
	 * UI5 event-delegate lifecycle hook: animates every captured displaced item
	 * from its previous visual position to its resting post-render position in
	 * three batched passes (cancel → read → animate).
	 */
	onAfterRendering(): void {
		const pending = this._pending;
		if (!pending) return;
		this._pending = undefined;

		const entries: Array<{ dom: HTMLElement; fromRect: DOMRect }> = [];
		for (const [item, fromRect] of pending) {
			const dom = item.getDomRef() as HTMLElement | null;
			if (!dom) continue;
			entries.push({ dom, fromRect });
		}
		if (entries.length === 0) return;

		// Pass 1: cancel any in-flight swap animations before measuring resting rects.
		for (const { dom } of entries) {
			for (const anim of dom.getAnimations()) {
				if (anim.id === SWAP_ANIMATION_ID) anim.cancel();
			}
		}

		// Pass 2: read all post-render resting rects in one batch.
		const deltas: Array<{ dom: HTMLElement; dx: number; dy: number }> = [];
		for (const { dom, fromRect } of entries) {
			const toRect = dom.getBoundingClientRect();
			const dx = fromRect.left - toRect.left;
			const dy = fromRect.top - toRect.top;
			if (dx !== 0 || dy !== 0) {
				deltas.push({ dom, dx, dy });
			}
		}

		// Pass 3: start all Web Animations in one batch.
		for (const { dom, dx, dy } of deltas) {
			dom.animate(
				[{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
				{
					duration: SWAP_ANIMATION_DURATION_MS,
					easing: SWAP_ANIMATION_EASING,
					id: SWAP_ANIMATION_ID,
				},
			);
		}
	}

	override destroy(): void {
		this._pending = undefined;
		if (this._getItems) {
			for (const item of this._getItems()) {
				const dom = item.getDomRef() as HTMLElement | null;
				if (!dom) continue;
				for (const anim of dom.getAnimations()) {
					if (anim.id === SWAP_ANIMATION_ID) anim.cancel();
				}
			}
		}
		this._getItems = null;
		super.destroy();
	}
}
