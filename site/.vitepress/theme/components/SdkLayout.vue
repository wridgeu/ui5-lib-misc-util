<script setup lang="ts">
/**
 * Custom VitePress layout wrapper that mounts the navbar `VersionSwitcher`, desktop sidebar
 * toggle/resizer, and progressive fullscreen/zoom viewers for Mermaid diagrams, overflowing
 * tables, and guide images.
 */
import { enableZoom, type Zoom } from "pele/core";
import { inBrowser, onContentUpdated, useRoute } from "vitepress";
import DefaultTheme, { useSidebar } from "vitepress/theme";
import { nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from "vue";
import { trapModalTab } from "../modalTrap";
import { SIDEBAR_MIN_WIDTH, useDesktopSidebar } from "../useDesktopSidebar";
import VersionSwitcher from "./VersionSwitcher.vue";

const EXPAND_ICON =
	'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';

/** Derives a human-readable modal title from the nearest preceding heading, card, or tabpanel. */
function findTableTitle(anchor: Element): string {
	let prev = anchor.previousElementSibling;
	for (let steps = 0; prev && steps < 5; steps++) {
		if (/^H[1-6]$/.test(prev.tagName)) {
			const text = prev.textContent
				?.replace(/\u200B/g, "")
				.replace(/#\s*$/, "")
				.trim();
			if (text) return text;
		}
		prev = prev.previousElementSibling;
	}
	const cardTitle = anchor
		.closest(".sdk-member-card")
		?.querySelector<HTMLElement>(":scope > div:first-child strong")
		?.textContent?.trim();
	if (cardTitle) return cardTitle;
	const tabId = anchor.closest('[role="tabpanel"]')?.getAttribute("aria-labelledby");
	if (tabId) {
		const tabLabel = document.getElementById(tabId)?.textContent?.trim();
		if (tabLabel) return tabLabel;
	}
	return "Table";
}

/** Returns `true` when `table` (or its `.sdk-table-wrap` container) overflows horizontally. */
function isTableOverflowing(table: HTMLTableElement): boolean {
	const wrap = table.closest<HTMLElement>(".sdk-table-wrap");
	return (
		(wrap ? wrap.scrollWidth > wrap.clientWidth + 2 : false) ||
		table.scrollWidth > table.clientWidth + 2
	);
}

const IMAGE_MIN_SCALE = 0.5;
const IMAGE_MAX_SCALE = 6;
const IMAGE_ZOOM_STEP = 1.25;

const route = useRoute();
const { hasSidebar } = useSidebar();
const sidebar = useDesktopSidebar(hasSidebar);

const fullscreenSvg = shallowRef<SVGSVGElement | null>(null);
const fullscreenTable = shallowRef<{ table: HTMLTableElement; title: string } | null>(null);
const fullscreenImage = shallowRef<{
	src: string;
	alt: string;
	fallbackWidth: number;
	fallbackHeight: number;
} | null>(null);
const imageScale = ref(1);
const imagePan = ref({ x: 0, y: 0 });
const imageBaseSize = ref<{ width: number; height: number } | null>(null);
const imageDragging = ref(false);
const modalCanvasRef = ref<HTMLElement | null>(null);
const tableModalBodyRef = ref<HTMLElement | null>(null);
const imageCanvasRef = ref<HTMLElement | null>(null);
const imageModalImgRef = ref<HTMLImageElement | null>(null);
const modalCardRef = ref<HTMLElement | null>(null);
const inertBackground = new Set<HTMLElement>();

function restoreBackground(): void {
	for (const sibling of inertBackground) sibling.inert = false;
	inertBackground.clear();
}

// Teleported dialogs share the document's tab order, including positive indices.
watch(
	// Vue may reuse the card if the same viewer closes and reopens in one tick.
	[fullscreenSvg, fullscreenTable, fullscreenImage],
	() => {
		restoreBackground();
		const card = modalCardRef.value;
		if (!card) return;
		for (const sibling of document.body.children) {
			if (sibling instanceof HTMLElement && !sibling.contains(card) && !sibling.inert) {
				sibling.inert = true;
				inertBackground.add(sibling);
			}
		}
	},
	{ flush: "post" },
);
const modalCloseRef = ref<HTMLButtonElement | null>(null);

let activeZooms: Zoom[] = [];
let modalZoom: Zoom | null = null;
let tableResizeObserver: ResizeObserver | null = null;
let docMutationObserver: MutationObserver | null = null;
let pendingTableSync = false;
let injectedToolbars: HTMLElement[] = [];
let injectedImageToolbars: HTMLElement[] = [];
let boundImages: Array<{ img: HTMLImageElement; onClick: () => void }> = [];
let imageDragState: {
	pointerId: number;
	startX: number;
	startY: number;
	panX: number;
	panY: number;
} | null = null;
let previouslyFocused: HTMLElement | null = null;
let previousBodyOverflow = "";
let scrollLocked = false;

function lockScroll(): void {
	if (!inBrowser || scrollLocked) return;
	previouslyFocused =
		document.activeElement instanceof HTMLElement ? document.activeElement : null;
	previousBodyOverflow = document.body.style.overflow;
	document.body.style.overflow = "hidden";
	scrollLocked = true;
}

function unlockScroll(): void {
	if (!inBrowser || !scrollLocked) return;
	document.body.style.overflow = previousBodyOverflow;
	scrollLocked = false;
}

function destroyModalZoom(): void {
	modalZoom?.destroy();
	modalZoom = null;
}

function isAnyFullscreenOpen(): boolean {
	return Boolean(fullscreenSvg.value || fullscreenTable.value || fullscreenImage.value);
}

function resetImageTransform(): void {
	imageScale.value = 1;
	imagePan.value = { x: 0, y: 0 };
	imageDragging.value = false;
	imageDragState = null;
}

/** Fits the fullscreen image into the current modal canvas while preserving its aspect ratio. */
function updateImageBaseSize(): void {
	const canvas = imageCanvasRef.value;
	const img = imageModalImgRef.value;
	const entry = fullscreenImage.value;
	if (!canvas || !img || !entry) return;
	const natW = img.naturalWidth || entry.fallbackWidth;
	const natH = img.naturalHeight || entry.fallbackHeight;
	if (!natW || !natH) return;
	const pad = 48;
	const availW = Math.max(120, canvas.clientWidth - pad);
	const availH = Math.max(120, canvas.clientHeight - pad);
	const ratio = Math.min(availW / natW, availH / natH);
	imageBaseSize.value = {
		width: Math.round(natW * ratio),
		height: Math.round(natH * ratio),
	};
}

/** Zooms the fullscreen image to `nextScale`, keeping `anchor` (pointer position) fixed in place. */
function zoomImageTo(nextScale: number, anchor?: { x: number; y: number }): void {
	const clamped = Math.min(IMAGE_MAX_SCALE, Math.max(IMAGE_MIN_SCALE, nextScale));
	const prev = imageScale.value;
	if (Math.abs(clamped - prev) < 1e-4) return;
	if (clamped <= 1) {
		imageScale.value = clamped;
		imagePan.value = { x: 0, y: 0 };
		imageDragging.value = false;
		imageDragState = null;
		return;
	}
	const ratio = clamped / prev;
	if (anchor && imageCanvasRef.value) {
		const rect = imageCanvasRef.value.getBoundingClientRect();
		const cx = anchor.x - (rect.left + rect.width / 2);
		const cy = anchor.y - (rect.top + rect.height / 2);
		imagePan.value = {
			x: cx - (cx - imagePan.value.x) * ratio,
			y: cy - (cy - imagePan.value.y) * ratio,
		};
	} else {
		imagePan.value = {
			x: imagePan.value.x * ratio,
			y: imagePan.value.y * ratio,
		};
	}
	imageScale.value = clamped;
}

function zoomImageBy(factor: number, anchor?: { x: number; y: number }): void {
	zoomImageTo(imageScale.value * factor, anchor);
}

function onImageModalWheel(e: WheelEvent): void {
	const factor = e.deltaY < 0 ? IMAGE_ZOOM_STEP : 1 / IMAGE_ZOOM_STEP;
	zoomImageBy(factor, { x: e.clientX, y: e.clientY });
}

function onImageModalDblClick(e: MouseEvent): void {
	if (imageScale.value > 1.05) {
		resetImageTransform();
	} else {
		zoomImageTo(2.5, { x: e.clientX, y: e.clientY });
	}
}

function onImagePointerDown(e: PointerEvent): void {
	if (e.button !== 0 || imageScale.value <= 1) return;
	const target = e.currentTarget as HTMLElement | null;
	target?.setPointerCapture(e.pointerId);
	imageDragging.value = true;
	imageDragState = {
		pointerId: e.pointerId,
		startX: e.clientX,
		startY: e.clientY,
		panX: imagePan.value.x,
		panY: imagePan.value.y,
	};
}

function onImagePointerMove(e: PointerEvent): void {
	if (!imageDragState || imageDragState.pointerId !== e.pointerId || imageScale.value <= 1)
		return;
	imagePan.value = {
		x: imageDragState.panX + (e.clientX - imageDragState.startX),
		y: imageDragState.panY + (e.clientY - imageDragState.startY),
	};
}

function onImagePointerUp(e: PointerEvent): void {
	if (!imageDragState || imageDragState.pointerId !== e.pointerId) return;
	const target = e.currentTarget as HTMLElement | null;
	if (target?.hasPointerCapture(e.pointerId)) {
		target.releasePointerCapture(e.pointerId);
	}
	imageDragging.value = false;
	imageDragState = null;
}

function closeFullscreen(options?: { restoreFocus?: boolean }): void {
	if (!isAnyFullscreenOpen()) return;
	destroyModalZoom();
	fullscreenSvg.value = null;
	fullscreenTable.value = null;
	fullscreenImage.value = null;
	imageBaseSize.value = null;
	resetImageTransform();
	unlockScroll();
	restoreBackground();
	const target = previouslyFocused;
	previouslyFocused = null;
	if (options?.restoreFocus !== false && target?.isConnected) {
		target.focus();
	}
}

function openFullscreen(svgEl: SVGSVGElement): void {
	lockScroll();
	fullscreenTable.value = null;
	fullscreenImage.value = null;
	const clone = svgEl.cloneNode(true) as SVGSVGElement;
	const w = clone.getAttribute("width");
	const hAttr = clone.getAttribute("height");
	if (w && hAttr) {
		clone.setAttribute("viewBox", `0 0 ${w} ${hAttr}`);
	}
	// Reset only layout/interaction styles mutated by enableZoom; keep pele's `--_*` CSS variables intact.
	clone.style.width = "";
	clone.style.height = "auto";
	clone.style.maxWidth = "100%";
	clone.style.margin = "";
	clone.style.display = "";
	clone.style.cursor = "";
	clone.style.userSelect = "";
	clone.style.touchAction = "";
	fullscreenSvg.value = clone;
}

function openTableFullscreen(tableEl: HTMLTableElement, title: string): void {
	lockScroll();
	destroyModalZoom();
	fullscreenSvg.value = null;
	fullscreenImage.value = null;
	const clone = tableEl.cloneNode(true) as HTMLTableElement;
	clone.removeAttribute("id");
	for (const withId of clone.querySelectorAll("[id]")) {
		withId.removeAttribute("id");
	}
	fullscreenTable.value = { table: clone, title };
}

function openImageFullscreen(imgEl: HTMLImageElement): void {
	const src = imgEl.currentSrc || imgEl.getAttribute("src");
	if (!src) return;
	lockScroll();
	destroyModalZoom();
	fullscreenSvg.value = null;
	fullscreenTable.value = null;
	imageBaseSize.value = null;
	resetImageTransform();
	fullscreenImage.value = {
		src,
		alt: imgEl.getAttribute("alt")?.trim() || "Image",
		fallbackWidth: imgEl.naturalWidth || imgEl.clientWidth,
		fallbackHeight: imgEl.naturalHeight || imgEl.clientHeight,
	};
}

function onTableModalBodyClick(e: MouseEvent): void {
	if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
	const target =
		e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
	if (!target || target.target === "_blank" || target.hasAttribute("download")) return;
	closeFullscreen({ restoreFocus: false });
}

function onHashChange(): void {
	if (isAnyFullscreenOpen()) {
		closeFullscreen({ restoreFocus: false });
	}
}

function onWindowResize(): void {
	if (fullscreenImage.value) {
		updateImageBaseSize();
	}
}

const IMAGE_PAN_KEYS: Readonly<Record<string, readonly [number, number]>> = {
	ArrowLeft: [40, 0],
	ArrowRight: [-40, 0],
	ArrowUp: [0, 40],
	ArrowDown: [0, -40],
};

function handleImageKeyDown(e: KeyboardEvent): void {
	if (e.ctrlKey || e.metaKey || e.altKey) return;
	if (e.key === "+" || e.key === "=") {
		e.preventDefault();
		zoomImageBy(IMAGE_ZOOM_STEP);
	} else if (e.key === "-" || e.key === "_") {
		e.preventDefault();
		zoomImageBy(1 / IMAGE_ZOOM_STEP);
	} else if (e.key === "0") {
		e.preventDefault();
		resetImageTransform();
	} else if (imageScale.value > 1 && Object.hasOwn(IMAGE_PAN_KEYS, e.key)) {
		const [dx, dy] = IMAGE_PAN_KEYS[e.key];
		e.preventDefault();
		imagePan.value = { x: imagePan.value.x + dx, y: imagePan.value.y + dy };
	}
}

function onKeyDown(e: KeyboardEvent): void {
	if (!isAnyFullscreenOpen()) return;
	if (e.key === "Escape") {
		closeFullscreen();
	} else if (e.key === "Tab") {
		trapModalTab(e, modalCardRef.value);
	} else if (fullscreenImage.value) {
		handleImageKeyDown(e);
	}
}

function destroyZooms(): void {
	for (const zoom of activeZooms) {
		zoom.destroy();
	}
	activeZooms = [];
}

function cleanupExpandableTables(): void {
	tableResizeObserver?.disconnect();
	tableResizeObserver = null;
	docMutationObserver?.disconnect();
	docMutationObserver = null;
	for (const bar of injectedToolbars) {
		bar.remove();
	}
	injectedToolbars = [];
}

function cleanupExpandableImages(): void {
	for (const bar of injectedImageToolbars) {
		bar.remove();
	}
	injectedImageToolbars = [];
	for (const { img, onClick } of boundImages) {
		img.removeEventListener("click", onClick);
		img.classList.remove("sdk-zoomable-image");
	}
	boundImages = [];
}

/** Returns `true` when every DOM mutation record only involves our injected expand toolbars. */
function isToolbarMutation(records: MutationRecord[]): boolean {
	return records.every((record) => {
		const nodes = [...record.addedNodes, ...record.removedNodes];
		return (
			nodes.length > 0 &&
			nodes.every(
				(n) =>
					n instanceof HTMLElement &&
					(n.classList.contains("sdk-table-toolbar") ||
						n.classList.contains("sdk-image-toolbar")),
			)
		);
	});
}

function attachExpandableTables(): void {
	if (!inBrowser) return;
	cleanupExpandableTables();

	const entries: Array<{ table: HTMLTableElement; toolbar: HTMLElement }> = [];
	const syncVisibility = (): void => {
		const states = entries.map(({ table }) => isTableOverflowing(table));
		for (let i = 0; i < entries.length; i++) {
			entries[i].toolbar.hidden = !states[i];
		}
	};

	const observer =
		typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncVisibility) : null;
	tableResizeObserver = observer;

	for (const table of document.querySelectorAll<HTMLTableElement>(".vp-doc table")) {
		if (table.closest(".sdk-mermaid-modal")) continue;
		const anchor = table.closest<HTMLElement>(".sdk-table-wrap") ?? table;
		const parent = anchor.parentNode;
		if (!parent) continue;

		const toolbar = document.createElement("div");
		toolbar.className = "sdk-table-toolbar";
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "sdk-table-expand";
		btn.setAttribute("aria-label", "Expand table");
		btn.title = "Expand table";
		btn.innerHTML = `${EXPAND_ICON}<span>Expand table</span>`;
		btn.addEventListener("click", () => openTableFullscreen(table, findTableTitle(anchor)));
		toolbar.append(btn);
		parent.insertBefore(toolbar, anchor);

		injectedToolbars.push(toolbar);
		entries.push({ table, toolbar });
		observer?.observe(anchor);
		if (anchor !== table) observer?.observe(table);
	}
	syncVisibility();

	const docRoot = document.querySelector<HTMLElement>(".vp-doc");
	if (docRoot && typeof MutationObserver !== "undefined") {
		docMutationObserver = new MutationObserver((records) => {
			if (isToolbarMutation(records) || pendingTableSync) return;
			pendingTableSync = true;
			void nextTick(() => {
				pendingTableSync = false;
				attachExpandableTables();
				attachExpandableImages();
			});
		});
		docMutationObserver.observe(docRoot, { childList: true, subtree: true });
	}
}

function isZoomableDocImage(img: HTMLImageElement): boolean {
	return (
		!img.closest(".sdk-mermaid-modal") &&
		!img.closest("a") &&
		!img.classList.contains("no-zoom")
	);
}

function createImageToolbar(label: string, onClick: () => void): HTMLElement {
	const toolbar = document.createElement("div");
	toolbar.className = "sdk-image-toolbar";
	const btn = document.createElement("button");
	btn.type = "button";
	btn.className = "sdk-table-expand";
	btn.setAttribute("aria-label", label);
	btn.title = "Expand and zoom image";
	btn.innerHTML = `${EXPAND_ICON}<span>Expand image</span>`;
	btn.addEventListener("click", onClick);
	toolbar.append(btn);
	return toolbar;
}

function attachExpandableImages(): void {
	if (!inBrowser) return;
	cleanupExpandableImages();

	for (const img of document.querySelectorAll<HTMLImageElement>(".vp-doc img")) {
		if (!isZoomableDocImage(img)) continue;
		const parentEl = img.parentElement;
		const isStandaloneParagraph =
			parentEl?.tagName === "P" &&
			parentEl.children.length === 1 &&
			parentEl.textContent?.trim() === "";
		const anchor: Element = isStandaloneParagraph ? parentEl : img;
		const container = anchor.parentNode;
		if (!container) continue;

		// Avoid inserting a block <div> toolbar inside inline/phrasing containers like <p> with text or <span>,
		// and skip binding mouse-only click handlers where no keyboard-focusable expand trigger can be added.
		const isPhrasingParent =
			parentEl !== null &&
			/^(P|SPAN|EM|STRONG|SMALL|LABEL|TD|TH|LI)$/i.test(parentEl.tagName) &&
			!isStandaloneParagraph;
		if (isPhrasingParent) continue;

		const onClick = (): void => openImageFullscreen(img);
		img.classList.add("sdk-zoomable-image");
		img.addEventListener("click", onClick);
		boundImages.push({ img, onClick });

		const alt = img.getAttribute("alt")?.trim();
		const toolbar = createImageToolbar(alt ? `Expand image: ${alt}` : "Expand image", onClick);
		container.insertBefore(toolbar, anchor);
		injectedImageToolbars.push(toolbar);
	}
}

function configureZoomToolbar(container: HTMLElement, svgEl?: SVGSVGElement | null): void {
	const toolbar = container.querySelector<HTMLElement>(".pele-zoom");
	if (!toolbar) return;
	// Render controls as a compact horizontal row so short diagrams never clip or overlap them.
	toolbar.style.flexDirection = "row";
	toolbar.style.alignItems = "center";
	toolbar.style.zIndex = "1";
	// Clear pele's inline button background so CSS hover/focus states in horizon.css apply cleanly.
	for (const button of toolbar.querySelectorAll<HTMLButtonElement>("button")) {
		button.style.background = "";
	}
	if (svgEl && !toolbar.querySelector(".pele-zoom-fullscreen")) {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "pele-zoom-fullscreen";
		btn.setAttribute("aria-label", "Open fullscreen");
		btn.title = "Open fullscreen";
		btn.innerHTML = EXPAND_ICON;
		btn.addEventListener("click", () => openFullscreen(svgEl));
		toolbar.append(btn);
	}
}

function attachMermaidZoom(): void {
	if (!inBrowser) return;
	destroyZooms();
	for (const el of document.querySelectorAll<HTMLElement>(".sdk-mermaid.pele")) {
		activeZooms.push(enableZoom(el, { always: true, maxScale: 4 }));
		configureZoomToolbar(el, el.querySelector<SVGSVGElement>("svg"));
	}
}

function attachEnhancements(): void {
	attachMermaidZoom();
	attachExpandableTables();
	attachExpandableImages();
}

watch(fullscreenSvg, (svgClone) => {
	destroyModalZoom();
	if (!svgClone) return;
	void nextTick(() => {
		if (modalCanvasRef.value) {
			modalCanvasRef.value.replaceChildren(svgClone);
			modalZoom = enableZoom(modalCanvasRef.value, { always: true, maxScale: 6 });
			configureZoomToolbar(modalCanvasRef.value);
		}
		modalCloseRef.value?.focus();
	});
});

watch(fullscreenTable, (entry) => {
	if (!entry) return;
	void nextTick(() => {
		tableModalBodyRef.value?.replaceChildren(entry.table);
		modalCloseRef.value?.focus();
	});
});

watch(fullscreenImage, (entry) => {
	if (!entry) return;
	void nextTick(() => {
		updateImageBaseSize();
		modalCloseRef.value?.focus();
	});
});

watch(
	() => route.path,
	() => {
		closeFullscreen({ restoreFocus: false });
	},
);

onContentUpdated(() => {
	attachEnhancements();
});

onMounted(() => {
	window.addEventListener("keydown", onKeyDown);
	window.addEventListener("hashchange", onHashChange);
	window.addEventListener("resize", onWindowResize);
});

onUnmounted(() => {
	restoreBackground();
	window.removeEventListener("keydown", onKeyDown);
	window.removeEventListener("hashchange", onHashChange);
	window.removeEventListener("resize", onWindowResize);
	destroyModalZoom();
	destroyZooms();
	cleanupExpandableTables();
	cleanupExpandableImages();
	unlockScroll();
});
</script>

<template>
	<DefaultTheme.Layout>
		<template #nav-bar-content-before>
			<button
				v-if="hasSidebar"
				type="button"
				class="sdk-sidebar-toggle"
				:aria-expanded="!sidebar.isCollapsed.value"
				aria-controls="VPSidebarNav"
				:aria-label="sidebar.isCollapsed.value ? 'Show sidebar' : 'Hide sidebar'"
				:title="sidebar.isCollapsed.value ? 'Show sidebar' : 'Hide sidebar'"
				@click="sidebar.toggle"
			>
				<svg
					width="16"
					height="16"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<rect x="3" y="3" width="18" height="18" rx="2" />
					<path d="M9 3v18" />
					<path v-if="sidebar.isCollapsed.value" d="m14 9 3 3-3 3" />
					<path v-else d="m16 15-3-3 3-3" />
				</svg>
			</button>
		</template>
		<template #nav-bar-content-after>
			<VersionSwitcher />
		</template>
		<template #nav-screen-content-after>
			<VersionSwitcher />
		</template>
		<template #layout-bottom>
			<div
				v-if="hasSidebar && !sidebar.isCollapsed.value"
				class="sdk-sidebar-resizer"
				:class="{ 'sdk-sidebar-resizer--active': sidebar.isResizing.value }"
				role="separator"
				aria-orientation="vertical"
				aria-label="Resize navigation sidebar"
				aria-controls="VPSidebarNav"
				:aria-valuemin="SIDEBAR_MIN_WIDTH"
				:aria-valuemax="sidebar.maxWidth.value"
				:aria-valuenow="sidebar.effectiveWidth.value"
				tabindex="0"
				title="Drag to resize sidebar (double-click to reset)"
				@pointerdown.prevent="sidebar.onPointerDown"
				@pointermove="sidebar.onPointerMove"
				@pointerup="sidebar.endDrag"
				@pointercancel="sidebar.endDrag"
				@dblclick="sidebar.resetWidth"
				@keydown="sidebar.onKeyDown"
			/>
		</template>
	</DefaultTheme.Layout>

	<Teleport v-if="inBrowser && fullscreenSvg" to="body">
		<div
			class="sdk-mermaid-modal"
			role="dialog"
			aria-modal="true"
			aria-label="Diagram fullscreen viewer"
			@click.self="closeFullscreen()"
		>
			<div ref="modalCardRef" class="sdk-mermaid-modal-card">
				<div class="sdk-table-modal-header">
					<strong class="sdk-table-modal-title">Diagram</strong>
					<button
						ref="modalCloseRef"
						type="button"
						class="sdk-table-modal-close"
						aria-label="Close fullscreen"
						title="Close (Esc)"
						@click="closeFullscreen()"
					>
						<svg
							width="14"
							height="14"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M18 6L6 18M6 6l12 12" />
						</svg>
					</button>
				</div>
				<div ref="modalCanvasRef" class="sdk-mermaid-modal-canvas pele" />
			</div>
		</div>
	</Teleport>

	<Teleport v-if="inBrowser && fullscreenTable" to="body">
		<div
			class="sdk-mermaid-modal"
			role="dialog"
			aria-modal="true"
			:aria-label="fullscreenTable.title"
			@click.self="closeFullscreen()"
		>
			<div ref="modalCardRef" class="sdk-table-modal-card">
				<div class="sdk-table-modal-header">
					<strong class="sdk-table-modal-title">{{ fullscreenTable.title }}</strong>
					<button
						ref="modalCloseRef"
						type="button"
						class="sdk-table-modal-close"
						aria-label="Close expanded table"
						title="Close (Esc)"
						@click="closeFullscreen()"
					>
						✕
					</button>
				</div>
				<div
					ref="tableModalBodyRef"
					class="sdk-table-modal-body vp-doc"
					tabindex="0"
					@click="onTableModalBodyClick"
				/>
			</div>
		</div>
	</Teleport>

	<Teleport v-if="inBrowser && fullscreenImage" to="body">
		<div
			class="sdk-mermaid-modal"
			role="dialog"
			aria-modal="true"
			:aria-label="fullscreenImage.alt"
			@click.self="closeFullscreen()"
		>
			<div ref="modalCardRef" class="sdk-image-modal-card">
				<div class="sdk-table-modal-header">
					<strong class="sdk-table-modal-title">{{ fullscreenImage.alt }}</strong>
					<div class="sdk-image-modal-controls">
						<button
							type="button"
							class="sdk-sample-btn"
							aria-label="Zoom out"
							title="Zoom out (-)"
							:disabled="imageScale <= IMAGE_MIN_SCALE + 0.001"
							@click="zoomImageBy(1 / IMAGE_ZOOM_STEP)"
						>
							−
						</button>
						<button
							type="button"
							class="sdk-sample-btn sdk-image-zoom-reset"
							:aria-label="`Reset zoom (${Math.round(imageScale * 100)}%)`"
							title="Reset zoom (0)"
							@click="resetImageTransform()"
						>
							{{ Math.round(imageScale * 100) }}%
						</button>
						<button
							type="button"
							class="sdk-sample-btn"
							aria-label="Zoom in"
							title="Zoom in (+)"
							:disabled="imageScale >= IMAGE_MAX_SCALE - 0.001"
							@click="zoomImageBy(IMAGE_ZOOM_STEP)"
						>
							+
						</button>
						<button
							ref="modalCloseRef"
							type="button"
							class="sdk-table-modal-close"
							aria-label="Close expanded image"
							title="Close (Esc)"
							@click="closeFullscreen()"
						>
							✕
						</button>
					</div>
				</div>
				<div
					ref="imageCanvasRef"
					class="sdk-image-modal-canvas"
					:class="{
						'sdk-image-modal-canvas--pannable': imageScale > 1,
						'sdk-image-modal-canvas--dragging': imageDragging,
					}"
					@wheel.prevent="onImageModalWheel"
					@dblclick="onImageModalDblClick"
					@pointerdown="onImagePointerDown"
					@pointermove="onImagePointerMove"
					@pointerup="onImagePointerUp"
					@pointercancel="onImagePointerUp"
				>
					<img
						ref="imageModalImgRef"
						:src="fullscreenImage.src"
						:alt="fullscreenImage.alt"
						class="sdk-image-modal-img"
						:class="{ 'sdk-image-modal-img--sized': Boolean(imageBaseSize) }"
						draggable="false"
						:style="
							imageBaseSize
								? {
										width: `${imageBaseSize.width * imageScale}px`,
										height: `${imageBaseSize.height * imageScale}px`,
										transform: `translate(${imagePan.x}px, ${imagePan.y}px)`,
									}
								: undefined
						"
						@load="updateImageBaseSize"
					/>
				</div>
			</div>
		</div>
	</Teleport>
</template>
