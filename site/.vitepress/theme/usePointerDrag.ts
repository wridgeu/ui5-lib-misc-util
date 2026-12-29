import { computed, onBeforeUnmount, shallowRef } from "vue";

/** Own one captured pointer until release, capture loss or removal of the drag surface. */
export function usePointerDrag<T>(onEnd?: () => void) {
	const drag = shallowRef<{ target: HTMLElement; pointerId: number; start: T } | null>(null);

	function begin(event: PointerEvent, start: T): boolean {
		const target = event.currentTarget;
		if (
			drag.value ||
			event.button !== 0 ||
			!event.isPrimary ||
			!(target instanceof HTMLElement)
		)
			return false;
		target.setPointerCapture(event.pointerId);
		drag.value = { target, pointerId: event.pointerId, start };
		return true;
	}

	function current(event: PointerEvent): T | undefined {
		return drag.value?.pointerId === event.pointerId ? drag.value.start : undefined;
	}

	function end(event?: PointerEvent): void {
		const active = drag.value;
		if (!active || (event && active.pointerId !== event.pointerId)) return;
		drag.value = null;
		const { target, pointerId } = active;
		if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
		onEnd?.();
	}

	onBeforeUnmount(() => end());
	return { active: computed(() => drag.value !== null), begin, current, end };
}
