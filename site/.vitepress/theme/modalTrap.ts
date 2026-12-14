/** Focusable interactive elements considered when trapping Tab navigation inside a modal dialog. */
const FOCUSABLE_SELECTOR =
	'button, a[href], input, select, textarea, iframe, details > summary:first-of-type, [contenteditable]:not([contenteditable="false"]), [tabindex]';

function isVisibleFocusable(el: HTMLElement): boolean {
	return (
		(el.tabIndex >= 0 ||
			(el.isContentEditable &&
				!el.hasAttribute("tabindex") &&
				!el.parentElement?.isContentEditable)) &&
		!el.hasAttribute("data-focus-wrap") &&
		!el.closest("[inert]") &&
		!el.matches(":disabled") &&
		el.checkVisibility({ visibilityProperty: true })
	);
}

function modalTabOrder(container: HTMLElement): HTMLElement[] {
	// Positive indices come first. Stable sorting preserves DOM order within each group.
	const rank = (el: HTMLElement) => (el.tabIndex > 0 ? el.tabIndex : Number.MAX_SAFE_INTEGER);
	return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)]
		.filter(isVisibleFocusable)
		.toSorted((a, b) => rank(a) - rank(b));
}

export function focusFirstModalElement(container: HTMLElement | null): void {
	if (!container) return;
	modalTabOrder(container)[0]?.focus();
}

function modalWrapTarget(
	container: HTMLElement,
	focusables: HTMLElement[],
	backward: boolean,
): HTMLElement | undefined {
	const first = focusables[0];
	const last = focusables[focusables.length - 1];
	const active = document.activeElement;
	let wrap = !container.contains(active) || active === (backward ? first : last);
	// A scripted focus target outside the tab order can sit past either boundary.
	if (
		!wrap &&
		active instanceof HTMLElement &&
		active.tabIndex < 0 &&
		!focusables.includes(active)
	) {
		const direction = backward
			? Node.DOCUMENT_POSITION_PRECEDING
			: Node.DOCUMENT_POSITION_FOLLOWING;
		wrap = !focusables.some(
			(el) => el.tabIndex <= 0 && (active.compareDocumentPosition(el) & direction) !== 0,
		);
		// Positive tab stops precede the first ordinary stop in the modal's tab order.
		if (wrap && backward) {
			return focusables.findLast((el) => el.tabIndex > 0) ?? last;
		}
	}
	if (!wrap) return undefined;
	return backward ? last : first;
}

/**
 * Traps keyboard `Tab` / `Shift+Tab` focus cycling within `container` while a fullscreen modal is open.
 *
 * Wraps from the last focusable element back to the first (and vice versa), or moves focus inside
 * the container if focus escaped outside it.
 */
export function trapModalTab(event: KeyboardEvent, container: HTMLElement | null): void {
	if (!container) return;
	const focusables = modalTabOrder(container);
	if (focusables.length === 0) {
		event.preventDefault();
		return;
	}
	const target = modalWrapTarget(container, focusables, event.shiftKey);
	if (!target) return;
	if (event.shiftKey && target instanceof HTMLIFrameElement) {
		// Move the starting point, then let the browser perform Shift+Tab.
		// It knows the frame's tab order, including shadow DOM and radio groups.
		const reverse = container.querySelector<HTMLElement>("[data-focus-reverse]");
		if (reverse) {
			reverse.focus({ preventScroll: true });
			if (document.activeElement === reverse) return;
		}
	}
	event.preventDefault();
	target.focus();
}
