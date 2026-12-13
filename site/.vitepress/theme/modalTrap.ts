/** Focusable interactive elements considered when trapping Tab navigation inside a modal dialog. */
const FOCUSABLE_SELECTOR =
	'button:not([disabled]):not([tabindex="-1"]), a[href]:not([tabindex="-1"]), input:not([disabled]):not([type="hidden"]):not([tabindex="-1"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]):not([tabindex="-1"]), iframe:not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])';

function isVisibleFocusable(el: HTMLElement): boolean {
	return (
		!el.hasAttribute("data-focus-wrap") &&
		!el.closest("[inert]") &&
		!el.matches(":disabled") &&
		el.checkVisibility({ visibilityProperty: true })
	);
}

export function focusFirstModalElement(container: HTMLElement | null): void {
	if (!container) return;
	[...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)]
		.find(isVisibleFocusable)
		?.focus();
}

/**
 * Traps keyboard `Tab` / `Shift+Tab` focus cycling within `container` while a fullscreen modal is open.
 *
 * Wraps from the last focusable element back to the first (and vice versa), or moves focus inside
 * the container if focus escaped outside it.
 */
export function trapModalTab(event: KeyboardEvent, container: HTMLElement | null): void {
	if (!container) return;
	const focusables = [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
		isVisibleFocusable,
	);
	if (focusables.length === 0) {
		event.preventDefault();
		return;
	}
	const first = focusables[0];
	const last = focusables[focusables.length - 1];
	const active = document.activeElement;
	if (event.shiftKey && (active === first || !container.contains(active))) {
		// Move the starting point, then let the browser perform Shift+Tab.
		// It knows the frame's tab order, including shadow DOM and radio groups.
		const reverse = container.querySelector<HTMLElement>("[data-focus-reverse]");
		if (last instanceof HTMLIFrameElement && reverse) {
			reverse.focus({ preventScroll: true });
			if (document.activeElement === reverse) return;
		}
		event.preventDefault();
		last.focus();
	} else if (!event.shiftKey && (active === last || !container.contains(active))) {
		event.preventDefault();
		first.focus();
	}
}
