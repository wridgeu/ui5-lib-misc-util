/**
 * @file Shared outer-wrapper, header, and shell landmark rendering helpers for spatial grid controls.
 * @internal
 */
import type RenderManager from "sap/ui/core/RenderManager";
import type Control from "sap/ui/core/Control";
import LabelEnablement from "sap/ui/core/LabelEnablement";
import { toCssTextAlign } from "./TextAlign";
import type { A11yHint } from "./A11yHints";
import { getStateText } from "./StateText";

/** State follows content in reading order. Movement hints are read through aria-describedby. */
export function renderCellDescriptions(
	rm: RenderManager,
	item: { getId(): string; getState(): string },
	hints: readonly A11yHint[],
	textClass: string,
): void {
	const state = item.getState().trim();
	const stateText = state ? getStateText(state) : "";
	if (stateText) {
		rm.openStart("span", `${item.getId()}-a11yState`).class(textClass).openEnd();
		rm.text(stateText);
		rm.close("span");
	}
	for (const hint of hints) {
		rm.openStart("span", hint.id).class(textClass).attr("aria-hidden", "true").openEnd();
		rm.text(hint.text);
		rm.close("span");
	}
}

/** Whether the grid needs space from its parent to resolve a flexible track. @internal */
export function isFlexibleTrack(value: string): boolean {
	return /fr\b|%/i.test(value);
}

/**
 * Repeat a single size for each cell. Explicit track lists already describe
 * the entire axis. Only a single breadth can be nested in `minmax(0, …)`.
 * @internal
 */
export function gridTemplate(count: number, value: string): string {
	const track = value.trim();
	if (/^(?:inherit$|repeat\()/i.test(track)) return track;
	let depth = 0;
	for (const char of track) {
		if (char === "(") depth++;
		else if (char === ")") depth--;
		else if (!depth && /\s/.test(char)) return track;
	}
	const size = /^(?:minmax|fit-content)\(/i.test(track) ? track : `minmax(0, ${track})`;
	return `repeat(${count}, ${size})`;
}

/**
 * Minimal control interface required by the shared grid shell/header renderer helpers.
 * Structurally satisfied by `CellGrid`, `BasicCellGrid`, and `CompartmentGrid`.
 *
 * @internal
 */
export interface GridShellControl extends Control {
	getHeader(): Control[];
	getTitle(): string;
	getSubtitle(): string;
	getHeaderTextAlign(): string;
	getAriaLabelledBy(): string[];
	getCornerShape(): string;
	getWidth(): string;
	getHeight(): string;
}

/**
 * Returns `true` when the control will emit a header element (either via its
 * `header` aggregation or via `title` / `subtitle`).
 *
 * @internal
 */
export function hasGridHeader(control: GridShellControl): boolean {
	return (
		control.getHeader().length > 0 || control.getTitle() !== "" || control.getSubtitle() !== ""
	);
}

/**
 * Returns the header element id (`<controlId>-header`) when a header will be
 * rendered, or `null` when no header is emitted.
 *
 * @internal
 */
export function gridHeaderIdIfPresent(control: GridShellControl): string | null {
	return hasGridHeader(control) ? `${control.getId()}-header` : null;
}

/**
 * Renders the outer layout wrapper `<div id="{id}" class="{classPrefix}" tabindex="-1">`,
 * applying tooltip, `--sharp`, any extra modifier classes, and inline `width` / `height`,
 * then invokes `renderBody` before closing the wrapper.
 *
 * @internal
 */
export function renderGridOuter(
	rm: RenderManager,
	control: GridShellControl,
	classPrefix: string,
	extraClasses: readonly string[],
	renderBody: () => void,
): void {
	rm.openStart("div", control).class(classPrefix).attr("tabindex", "-1");
	const tooltip = control.getTooltip_AsString();
	if (tooltip) rm.attr("title", tooltip);
	if (control.getCornerShape() === "Sharp") rm.class(`${classPrefix}--sharp`);
	for (const cls of extraClasses) {
		rm.class(cls);
	}
	const width = control.getWidth();
	if (width) rm.style("width", width);
	const height = control.getHeight();
	if (height) rm.style("height", height);
	rm.openEnd();

	renderBody();

	rm.close("div");
}

/**
 * Renders the optional header block above the shell:
 * 1. `header` aggregation is non-empty -- renders consumer controls.
 * 2. `title` or `subtitle` is set -- renders property-based title/subtitle with `--{classPrefix}-headerAlign`.
 * 3. Both empty -- no header element emitted.
 *
 * @internal
 */
export function renderGridHeader(
	rm: RenderManager,
	control: GridShellControl,
	classPrefix: string,
): void {
	const customHeader = control.getHeader();
	if (customHeader.length > 0) {
		rm.openStart("div", `${control.getId()}-header`).class(`${classPrefix}__header`).openEnd();
		for (const child of customHeader) {
			rm.renderControl(child);
		}
		rm.close("div");
		return;
	}
	const title = control.getTitle();
	const subtitle = control.getSubtitle();
	if (title === "" && subtitle === "") {
		return;
	}
	const headerId = `${control.getId()}-header`;
	const cssAlign = toCssTextAlign(control.getHeaderTextAlign());
	rm.openStart("div", headerId)
		.class(`${classPrefix}__header`)
		.style(`--${classPrefix}-headerAlign`, cssAlign)
		.openEnd();
	if (title !== "") {
		rm.openStart("span", `${headerId}-title`).class(`${classPrefix}__title`).openEnd();
		rm.text(title);
		rm.close("span");
	}
	if (subtitle !== "") {
		rm.openStart("span", `${headerId}-subtitle`).class(`${classPrefix}__subtitle`).openEnd();
		rm.text(subtitle);
		rm.close("span");
	}
	rm.close("div");
}

/**
 * Renders the bordered shell container (`#{id}-shell`), applying optional accent
 * and `--sharp` classes and promoting it to `role="region"` with `aria-labelledby`
 * when at least one accessible-name source (internal header, `ariaLabelledBy`, or
 * referencing `Label`) is present. Invokes `renderBody` inside the shell.
 *
 * @internal
 */
export function renderGridShell(
	rm: RenderManager,
	control: GridShellControl,
	classPrefix: string,
	accent: string | undefined,
	renderBody: () => void,
): void {
	const headerId = gridHeaderIdIfPresent(control);
	const hasExternalLabel =
		control.getAriaLabelledBy().length > 0 ||
		LabelEnablement.getReferencingLabels(control).length > 0;

	rm.openStart("div", `${control.getId()}-shell`).class(`${classPrefix}__shell`);
	if (accent) rm.class(`${classPrefix}__shell--accent-${accent.toLowerCase()}`);
	if (control.getCornerShape() === "Sharp") rm.class(`${classPrefix}__shell--sharp`);
	const shellA11y: Record<string, unknown> = {};
	if (headerId || hasExternalLabel) {
		shellA11y.role = "region";
		if (headerId) shellA11y.labelledby = { value: headerId, append: true };
	}
	rm.accessibilityState(control, shellA11y);
	rm.openEnd();

	renderBody();

	rm.close("div");
}
