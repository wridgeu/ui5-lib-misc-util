import { enableZoom, type Zoom } from "pele/core";
import { inBrowser, useRoute, type Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import {
	defineComponent,
	h,
	nextTick,
	onMounted,
	onUnmounted,
	ref,
	shallowRef,
	Teleport,
	watch,
} from "vue";
import ApiSymbolView from "./components/ApiSymbolView.vue";
import MigrationView from "./components/MigrationView.vue";
import SampleEmbed from "./components/SampleEmbed.vue";
import VersionSwitcher from "./components/VersionSwitcher.vue";
import "./horizon.css";

const EXPAND_ICON =
	'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
const FOCUSABLE_SELECTOR =
	'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function trapModalTab(e: KeyboardEvent, container: HTMLElement | null): void {
	if (!container) return;
	const focusables = [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
	if (focusables.length === 0) return;
	const first = focusables[0];
	const last = focusables[focusables.length - 1];
	const active = document.activeElement;
	if (e.shiftKey && (active === first || !container.contains(active))) {
		e.preventDefault();
		last.focus();
	} else if (!e.shiftKey && (active === last || !container.contains(active))) {
		e.preventDefault();
		first.focus();
	}
}

const SdkLayout = defineComponent({
	name: "SdkLayout",
	setup() {
		const route = useRoute();
		const fullscreenSvg = shallowRef<SVGSVGElement | null>(null);
		const modalCanvasRef = ref<HTMLElement | null>(null);
		const modalCardRef = ref<HTMLElement | null>(null);
		const modalCloseRef = ref<HTMLButtonElement | null>(null);
		let activeZooms: Zoom[] = [];
		let modalZoom: Zoom | null = null;
		let previouslyFocused: HTMLElement | null = null;
		let previousBodyOverflow = "";
		let scrollLocked = false;

		const unlockScroll = (): void => {
			if (!inBrowser || !scrollLocked) return;
			document.body.style.overflow = previousBodyOverflow;
			scrollLocked = false;
		};

		const destroyModalZoom = (): void => {
			modalZoom?.destroy();
			modalZoom = null;
		};

		const closeFullscreen = (): void => {
			if (!fullscreenSvg.value) return;
			destroyModalZoom();
			fullscreenSvg.value = null;
			unlockScroll();
			const target = previouslyFocused;
			previouslyFocused = null;
			if (target?.isConnected) target.focus();
		};

		const openFullscreen = (svgEl: SVGSVGElement): void => {
			if (inBrowser) {
				previouslyFocused =
					document.activeElement instanceof HTMLElement ? document.activeElement : null;
				if (!scrollLocked) {
					previousBodyOverflow = document.body.style.overflow;
					document.body.style.overflow = "hidden";
					scrollLocked = true;
				}
			}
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
		};

		const onKeyDown = (e: KeyboardEvent): void => {
			if (!fullscreenSvg.value) return;
			if (e.key === "Escape") {
				closeFullscreen();
			} else if (e.key === "Tab") {
				trapModalTab(e, modalCardRef.value);
			}
		};

		const destroyZooms = (): void => {
			for (const zoom of activeZooms) {
				zoom.destroy();
			}
			activeZooms = [];
		};

		const attachMermaidZoom = (): void => {
			if (!inBrowser) return;
			destroyZooms();
			for (const el of document.querySelectorAll<HTMLElement>(".sdk-mermaid.pele")) {
				activeZooms.push(enableZoom(el, { always: true, maxScale: 4 }));
				const toolbar = el.querySelector<HTMLElement>(".pele-zoom");
				const svgEl = el.querySelector<SVGSVGElement>("svg");
				if (toolbar && svgEl && !toolbar.querySelector(".pele-zoom-fullscreen")) {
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
		};

		watch(fullscreenSvg, (svgClone) => {
			destroyModalZoom();
			if (!svgClone) return;
			void nextTick(() => {
				if (modalCanvasRef.value) {
					modalCanvasRef.value.replaceChildren(svgClone);
					modalZoom = enableZoom(modalCanvasRef.value, { always: true, maxScale: 6 });
				}
				modalCloseRef.value?.focus();
			});
		});

		onMounted(() => {
			window.addEventListener("keydown", onKeyDown);
			void nextTick(attachMermaidZoom);
		});

		watch(
			() => route.path,
			() => {
				closeFullscreen();
				void nextTick(attachMermaidZoom);
			},
		);

		onUnmounted(() => {
			window.removeEventListener("keydown", onKeyDown);
			destroyModalZoom();
			destroyZooms();
			unlockScroll();
		});

		return () => [
			h(DefaultTheme.Layout, null, {
				"nav-bar-content-after": () => h(VersionSwitcher),
			}),
			inBrowser && fullscreenSvg.value
				? h(
						Teleport,
						{ to: "body" },
						h(
							"div",
							{
								class: "sdk-mermaid-modal",
								role: "dialog",
								"aria-modal": "true",
								"aria-label": "Diagram fullscreen viewer",
								onClick: (e: MouseEvent) => {
									if (e.target === e.currentTarget) closeFullscreen();
								},
							},
							[
								h("div", { ref: modalCardRef, class: "sdk-mermaid-modal-card" }, [
									h(
										"button",
										{
											ref: modalCloseRef,
											type: "button",
											class: "sdk-mermaid-modal-close",
											"aria-label": "Close fullscreen",
											title: "Close (Esc)",
											onClick: closeFullscreen,
										},
										"✕",
									),
									h("div", {
										ref: modalCanvasRef,
										class: "sdk-mermaid-modal-canvas pele",
									}),
								]),
							],
						),
					)
				: null,
		];
	},
});

const theme: Theme = {
	extends: DefaultTheme,
	Layout: SdkLayout,
	enhanceApp({ app }) {
		app.component("ApiSymbolView", ApiSymbolView);
		app.component("SampleEmbed", SampleEmbed);
		app.component("MigrationView", MigrationView);
	},
};

export default theme;
