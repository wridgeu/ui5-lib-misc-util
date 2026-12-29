/**
 * Composable for the desktop (>= 960px) collapsible and drag-/keyboard-resizable VitePress sidebar.
 * Drives VitePress's native `--vp-sidebar-width` token and `html.sdk-sidebar-collapsed` class,
 * persisting preferences in `localStorage`.
 */
import { inBrowser } from "vitepress";
import { onMounted, onUnmounted, ref, type Ref, watch } from "vue";
import { usePointerDrag } from "./usePointerDrag";

export const SIDEBAR_MIN_WIDTH = 180;
const SIDEBAR_MAX_WIDTH = 420;
const SIDEBAR_DEFAULT_WIDTH = 272;
const SIDEBAR_KEY_STEP = 16;
const SIDEBAR_DESKTOP_MIN = 960;
const STORAGE_WIDTH_KEY = "ui5-docs-sidebar-width";
const STORAGE_COLLAPSED_KEY = "ui5-docs-sidebar-collapsed";

function getMaxSidebarWidth(viewportWidth: number): number {
	return Math.min(
		SIDEBAR_MAX_WIDTH,
		Math.max(SIDEBAR_MIN_WIDTH + 40, Math.floor(viewportWidth * 0.33)),
	);
}

function clampSidebarWidth(width: number, viewportWidth: number): number {
	return Math.round(
		Math.min(getMaxSidebarWidth(viewportWidth), Math.max(SIDEBAR_MIN_WIDTH, width)),
	);
}

function readComputedSidebarWidth(): number {
	const raw = Number.parseFloat(
		getComputedStyle(document.documentElement).getPropertyValue("--vp-sidebar-width"),
	);
	return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : SIDEBAR_DEFAULT_WIDTH;
}

function readStorage(key: string): string | null {
	try {
		return window.localStorage.getItem(key);
	} catch {
		return null;
	}
}

function writeStorage(key: string, value: string | null): void {
	try {
		if (value === null) {
			window.localStorage.removeItem(key);
		} else {
			window.localStorage.setItem(key, value);
		}
	} catch {
		// Ignore private-browsing / quota storage errors.
	}
}

export function useDesktopSidebar(hasSidebar: Ref<boolean>) {
	const isCollapsed = ref(false);
	const customWidth = ref<number | null>(null);
	const effectiveWidth = ref(SIDEBAR_DEFAULT_WIDTH);
	const maxWidth = ref(SIDEBAR_MAX_WIDTH);
	const drag = usePointerDrag<{ x: number; width: number }>(() => {
		document.documentElement.classList.remove("sdk-sidebar-resizing");
		if (customWidth.value !== null) writeStorage(STORAGE_WIDTH_KEY, String(customWidth.value));
	});

	function sync(): void {
		if (!inBrowser) return;
		const root = document.documentElement;
		const vw = window.innerWidth;
		const isDesktop = vw >= SIDEBAR_DESKTOP_MIN;
		if (!isDesktop || !hasSidebar.value || isCollapsed.value) drag.end();
		maxWidth.value = getMaxSidebarWidth(vw);
		root.classList.toggle(
			"sdk-sidebar-collapsed",
			isDesktop && hasSidebar.value && isCollapsed.value,
		);
		if (isDesktop && customWidth.value !== null) {
			const clamped = clampSidebarWidth(customWidth.value, vw);
			root.style.setProperty("--vp-sidebar-width", `${clamped}px`);
			effectiveWidth.value = clamped;
		} else {
			root.style.removeProperty("--vp-sidebar-width");
			effectiveWidth.value = readComputedSidebarWidth();
		}
	}

	function toggle(): void {
		isCollapsed.value = !isCollapsed.value;
		writeStorage(STORAGE_COLLAPSED_KEY, isCollapsed.value ? "1" : "0");
		sync();
	}

	function setWidth(width: number): void {
		if (!inBrowser) return;
		const clamped = clampSidebarWidth(width, window.innerWidth);
		customWidth.value = clamped;
		if (!drag.active.value) writeStorage(STORAGE_WIDTH_KEY, String(clamped));
		sync();
	}

	function resetWidth(): void {
		customWidth.value = null;
		writeStorage(STORAGE_WIDTH_KEY, null);
		sync();
	}

	function onPointerDown(e: PointerEvent): void {
		if (!inBrowser || window.innerWidth < SIDEBAR_DESKTOP_MIN) return;
		if (drag.begin(e, { x: e.clientX, width: readComputedSidebarWidth() })) {
			document.documentElement.classList.add("sdk-sidebar-resizing");
		}
	}

	function onPointerMove(e: PointerEvent): void {
		const start = drag.current(e);
		if (start) setWidth(start.width + (e.clientX - start.x));
	}

	function onKeyDown(e: KeyboardEvent): void {
		if (e.ctrlKey || e.metaKey || e.altKey || !inBrowser) return;
		if (e.key === "ArrowLeft") {
			e.preventDefault();
			setWidth(effectiveWidth.value - SIDEBAR_KEY_STEP);
		} else if (e.key === "ArrowRight") {
			e.preventDefault();
			setWidth(effectiveWidth.value + SIDEBAR_KEY_STEP);
		} else if (e.key === "Home") {
			e.preventDefault();
			setWidth(SIDEBAR_MIN_WIDTH);
		} else if (e.key === "End") {
			e.preventDefault();
			setWidth(getMaxSidebarWidth(window.innerWidth));
		} else if (e.key === "Enter" || e.key === "0") {
			e.preventDefault();
			resetWidth();
		}
	}

	watch(hasSidebar, sync);

	onMounted(() => {
		if (readStorage(STORAGE_COLLAPSED_KEY) === "1") {
			isCollapsed.value = true;
		}
		const savedWidth = readStorage(STORAGE_WIDTH_KEY);
		if (savedWidth !== null) {
			const parsed = Number(savedWidth);
			if (Number.isFinite(parsed) && parsed >= SIDEBAR_MIN_WIDTH) {
				customWidth.value = parsed;
			}
		}
		sync();
		window.addEventListener("resize", sync);
	});

	onUnmounted(() => {
		if (inBrowser) {
			document.documentElement.classList.remove(
				"sdk-sidebar-collapsed",
				"sdk-sidebar-resizing",
			);
			document.documentElement.style.removeProperty("--vp-sidebar-width");
		}
		window.removeEventListener("resize", sync);
	});

	return {
		isCollapsed,
		isResizing: drag.active,
		effectiveWidth,
		maxWidth,
		toggle,
		resetWidth,
		onPointerDown,
		onPointerMove,
		endDrag: drag.end,
		onKeyDown,
	};
}
