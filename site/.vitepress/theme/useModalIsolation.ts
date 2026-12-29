import { inBrowser } from "vitepress";
import { onBeforeUnmount } from "vue";

let scrollLockCount = 0;
let savedBodyOverflow = "";
const inertRefCounts = new Map<HTMLElement, number>();

function collectOutsideSiblings(activeRoot: HTMLElement | null): Set<HTMLElement> {
	const next = new Set<HTMLElement>();
	if (!activeRoot) return next;
	for (
		let el: HTMLElement | null = activeRoot;
		el && el !== document.body;
		el = el.parentElement
	) {
		for (const sibling of el.parentElement?.children ?? []) {
			if (sibling instanceof HTMLElement && sibling !== el) {
				next.add(sibling);
			}
		}
	}
	return next;
}

/**
 * Coordinates body scroll locking and background `inert` isolation across
 * fullscreen overlays (both teleported modals and in-place expanded cards).
 * Refcounts shared state so overlapping or same-tick handoffs never clobber
 * body overflow or pre-existing externally `inert` nodes.
 */
export function useModalIsolation() {
	let locked = false;
	const heldInert = new Set<HTMLElement>();

	function isolate(activeRoot: HTMLElement | null): void {
		if (!inBrowser) return;
		const desired = collectOutsideSiblings(activeRoot);

		for (const el of heldInert) {
			if (desired.has(el)) continue;
			heldInert.delete(el);
			const remaining = (inertRefCounts.get(el) ?? 1) - 1;
			if (remaining <= 0) {
				inertRefCounts.delete(el);
				el.inert = false;
			} else {
				inertRefCounts.set(el, remaining);
			}
		}

		for (const el of desired) {
			if (heldInert.has(el)) continue;
			const current = inertRefCounts.get(el) ?? 0;
			// Preserve nodes that were already marked inert by external code.
			if (current === 0 && el.inert) continue;
			inertRefCounts.set(el, current + 1);
			el.inert = true;
			heldInert.add(el);
		}
	}

	function lock(activeRoot?: HTMLElement | null): void {
		if (!inBrowser) return;
		if (!locked) {
			if (scrollLockCount === 0) {
				savedBodyOverflow = document.body.style.overflow;
				document.body.style.overflow = "hidden";
			}
			scrollLockCount++;
			locked = true;
		}
		if (activeRoot !== undefined) {
			isolate(activeRoot);
		}
	}

	function unlock(): void {
		if (!inBrowser) return;
		isolate(null);
		if (locked) {
			locked = false;
			scrollLockCount = Math.max(0, scrollLockCount - 1);
			if (scrollLockCount === 0) {
				document.body.style.overflow = savedBodyOverflow;
			}
		}
	}

	onBeforeUnmount(() => unlock());

	return { lock, isolate, unlock };
}
