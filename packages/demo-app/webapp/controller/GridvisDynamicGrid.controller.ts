import type Event from "sap/ui/base/Event";
import type { StepInput$ChangeEvent } from "sap/m/StepInput";
import type { Switch$ChangeEvent } from "sap/m/Switch";
import type { Select$ChangeEvent } from "sap/m/Select";
import JSONModel from "sap/ui/model/json/JSONModel";
import UI5Element from "sap/ui/core/Element";
import type Control from "sap/ui/core/Control";
import type {
	DynamicGrid$ItemPressEvent,
	DynamicGrid$PlaceholderPressEvent,
} from "ui5/misc/util/gridvis/dynamicgrid/DynamicGrid";
import BaseController from "./BaseController";

interface PlaygroundItem {
	gridX: number;
	gridY: number;
	spanX: number;
	spanY: number;
	present: boolean;
	fillDirection: "Row" | "Column" | "None";
	fillScope: "All" | "Neighbors";
	title: string;
	subtitle: string;
	state: string;
}

interface Preset {
	name: string;
	category: string;
	critical: boolean;
	cols: number;
	rows: number;
	hint: string;
	items: PlaygroundItem[];
	/** Pre-rendered HTML thumbnail (plain CSS grid with role-coded cells). */
	thumbnailHtml?: string;
}

interface PlaygroundState {
	columns: number;
	rows: number;
	showPlaceholders: boolean;
	items: PlaygroundItem[];
	presets: Preset[];
	selectedKeys: string[];
	selectedKeysDisplay: string;
	mergeError: string;
	editor: {
		present: boolean;
		fillDirection: "Row" | "Column" | "None";
		fillScope: "All" | "Neighbors";
	};
}

/**
 * @namespace demo.util.app.controller
 */
export default class GridvisDynamicGrid extends BaseController {
	public onInit(): void {
		const initial: PlaygroundState = {
			columns: 5,
			rows: 5,
			showPlaceholders: true,
			items: [],
			presets: [],
			selectedKeys: [],
			selectedKeysDisplay: "",
			mergeError: "",
			editor: { present: true, fillDirection: "Row", fillScope: "All" },
		};
		const model = new JSONModel(initial);
		this.getView()!.setModel(model);

		const url = sap.ui.require.toUrl("demo/util/app/model/dynamicgrid-presets.json");
		void fetch(url)
			.then((r) => r.json() as Promise<{ presets: Preset[] }>)
			.then(({ presets }) => {
				// Attach a pre-rendered HTML thumbnail per preset so the view
				// can blit it through <core:HTML> without a live DynamicGrid
				// for each preset card.
				const withThumbs = presets.map((p) => ({
					...p,
					thumbnailHtml: GridvisDynamicGrid._renderPresetThumbnail(p),
				}));
				const first = withThumbs[0];
				// Arrays must be set via setProperty: setData merge can grow but
				// not shrink an existing array (it does index-by-index merge).
				model.setProperty("/items", first ? first.items.map((it) => ({ ...it })) : []);
				model.setProperty("/presets", withThumbs);
				model.setData(
					{
						columns: first ? first.cols : 5,
						rows: first ? first.rows : 5,
					},
					true,
				);
			});

		// Click delegate on the preset bar so the WHOLE card area is the click
		// target (VBox has no press event): walk up to the nearest
		// .demoPresetCard via Element.closestTo and load its bound preset.
		// attachBrowserEvent re-binds the handler after every rendering.
		(this.byId("presetBar") as Control).attachBrowserEvent("click", (e: jQuery.Event) =>
			this._handlePresetClick(e),
		);
	}

	/**
	 * Build the preset thumbnail markup. The controller's only job is to
	 * classify each visible cell into one of four roles (present, row-fill,
	 * col-fill, none) and emit CSS custom properties (`--x`, `--y`, `--sx`,
	 * `--sy`, plus `--cols`/`--rows` on the container) that the stylesheet
	 * consumes. All grid-template / grid-column / grid-row declarations,
	 * colors, and sizes live in the CSS; this method does not embed
	 * layout literals inline.
	 *
	 * The markup is rendered through `sap.ui.core.HTML`, the UI5 control
	 * designated for declarative HTML content inside a view. A fully
	 * control-based thumbnail (one UI5 control per cell × 30 cells ×
	 * 34 presets ≈ 1 000 elements) would be disproportionate for a
	 * static visualization.
	 */
	private static _renderPresetThumbnail(preset: Preset): string {
		const { cols, rows, items } = preset;

		const spanned = new Set<string>();
		for (const it of items) {
			if (!it.present) continue;
			const sx = it.spanX || 1;
			const sy = it.spanY || 1;
			for (let r = it.gridY; r < it.gridY + sy; r++) {
				for (let c = it.gridX; c < it.gridX + sx; c++) {
					if (c === it.gridX && r === it.gridY) continue;
					spanned.add(`${c}-${r}`);
				}
			}
		}

		const roleModifier = (it: PlaygroundItem): string => {
			if (it.present) return "demoPresetThumb__cell--present";
			if (it.fillDirection === "None") return "demoPresetThumb__cell--none";
			if (it.fillDirection === "Column") return "demoPresetThumb__cell--col";
			return "demoPresetThumb__cell--row";
		};

		const cells = items
			.filter((it) => !spanned.has(`${it.gridX}-${it.gridY}`))
			.map((it) => {
				const sx = it.present ? it.spanX || 1 : 1;
				const sy = it.present ? it.spanY || 1 : 1;
				const vars = `--x:${it.gridX};--y:${it.gridY};--sx:${sx};--sy:${sy}`;
				return `<div class="demoPresetThumb__cell ${roleModifier(it)}" style="${vars}"></div>`;
			})
			.join("");

		return `<div class="demoPresetThumb" style="--cols:${cols};--rows:${rows}">${cells}</div>`;
	}

	private _model(): JSONModel {
		return this.getView()!.getModel() as JSONModel;
	}

	private _items(): PlaygroundItem[] {
		return (this._model().getProperty("/items") as PlaygroundItem[]) ?? [];
	}

	private _setItems(items: PlaygroundItem[]): void {
		this._model().setProperty("/items", items);
	}

	private static _keyOf(item: PlaygroundItem): string {
		return `${item.gridX}-${item.gridY}`;
	}

	private _handlePresetClick(event: jQuery.Event): void {
		const target = event.target;
		if (!(target instanceof HTMLElement)) return;
		const cardEl = target.closest<HTMLElement>(".demoPresetCard");
		if (!cardEl) return;
		const cardControl = UI5Element.closestTo(cardEl);
		const ctx = cardControl?.getBindingContext();
		if (!ctx) return;
		this._loadPreset(ctx.getObject() as Preset);
	}

	private _loadPreset(preset: Preset): void {
		const model = this._model();
		// Arrays must be set via setProperty (see note at line ~84).
		model.setProperty(
			"/items",
			preset.items.map((it) => ({ ...it })),
		);
		model.setProperty("/selectedKeys", []);
		model.setData(
			{
				columns: preset.cols,
				rows: preset.rows,
				selectedKeysDisplay: "",
				mergeError: "",
				editor: { present: true, fillDirection: "Row", fillScope: "All" },
			},
			true,
		);
	}

	public onDimChange(_event: StepInput$ChangeEvent): void {
		const model = this._model();
		const columns = model.getProperty("/columns") as number;
		const rows = model.getProperty("/rows") as number;
		const items = this._items().filter((it) => it.gridX <= columns && it.gridY <= rows);
		// Clip spans so they stay inside the new bounds.
		for (const it of items) {
			if (it.gridX + it.spanX - 1 > columns) it.spanX = columns - it.gridX + 1;
			if (it.gridY + it.spanY - 1 > rows) it.spanY = rows - it.gridY + 1;
		}
		model.setProperty("/items", items);
		model.setProperty("/selectedKeys", []);
		model.setProperty("/selectedKeysDisplay", "");
	}

	public onReset(): void {
		const model = this._model();
		model.setProperty("/items", []);
		model.setProperty("/selectedKeys", []);
		model.setData(
			{
				columns: 5,
				rows: 5,
				showPlaceholders: true,
				selectedKeysDisplay: "",
				mergeError: "",
				editor: { present: true, fillDirection: "Row", fillScope: "All" },
			},
			true,
		);
	}

	public onItemPress(event: DynamicGrid$ItemPressEvent): void {
		const item = event.getParameter("item");
		if (!item) return;
		const key = item.getKey();
		const browserEvent = event.getParameter("browserEvent") as
			| { shiftKey?: boolean }
			| undefined;
		const shift = browserEvent?.shiftKey === true;

		const model = this._model();
		const current = (model.getProperty("/selectedKeys") as string[]) ?? [];
		let next: string[];
		if (shift) {
			next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
		} else {
			next = [key];
		}

		const firstKey = next[0];
		const firstItem = firstKey
			? this._items().find((it) => GridvisDynamicGrid._keyOf(it) === firstKey)
			: undefined;

		model.setProperty("/selectedKeys", next);
		model.setProperty("/mergeError", "");
		model.setData(
			{
				selectedKeysDisplay: next.join(", "),
				editor: {
					present: firstItem ? firstItem.present : true,
					fillDirection: firstItem ? firstItem.fillDirection : "Row",
					fillScope: firstItem ? firstItem.fillScope : "All",
				},
			},
			true,
		);
	}

	public onPlaceholderPress(event: DynamicGrid$PlaceholderPressEvent): void {
		const gridX = event.getParameter("gridX");
		const gridY = event.getParameter("gridY");
		if (gridX === undefined || gridY === undefined) return;
		const newItem: PlaygroundItem = {
			gridX,
			gridY,
			spanX: 1,
			spanY: 1,
			present: true,
			fillDirection: "Row",
			fillScope: "All",
			title: "new",
			subtitle: "",
			state: "default",
		};
		// Replace, not append: placeholders also cover absent items that were
		// not redistributed, and a second item on the same cell is skipped.
		const key = GridvisDynamicGrid._keyOf(newItem);
		this._setItems([
			...this._items().filter((it) => GridvisDynamicGrid._keyOf(it) !== key),
			newItem,
		]);
	}

	private _updateSelected(mutator: (item: PlaygroundItem) => void): void {
		const model = this._model();
		const selected = new Set((model.getProperty("/selectedKeys") as string[]) ?? []);
		if (selected.size === 0) return;
		const items = this._items().map((it) => {
			if (selected.has(GridvisDynamicGrid._keyOf(it))) {
				const copy = { ...it };
				mutator(copy);
				return copy;
			}
			return it;
		});
		this._setItems(items);
	}

	public onPresentChange(event: Switch$ChangeEvent): void {
		const state = event.getParameter("state") === true;
		this._updateSelected((it) => {
			it.present = state;
			// A present:false cell shows the grey-hatched placeholder only
			// when fillDirection is "None". The default "Row" redistributes
			// the vacated space into row neighbors, so toggling Present off
			// would silently absorb the cell instead of placeholdering it.
			// Users who want fill behavior can pick it explicitly afterwards.
			if (!state) it.fillDirection = "None";
		});
		// Keep the editor dropdown in sync with the data we just wrote.
		if (!state) {
			this._model().setProperty("/editor/fillDirection", "None");
		}
	}

	public onFillDirectionChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const key = selectedItem.getKey() as PlaygroundItem["fillDirection"];
		this._updateSelected((it) => {
			it.fillDirection = key;
		});
	}

	public onFillScopeChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const key = selectedItem.getKey() as PlaygroundItem["fillScope"];
		this._updateSelected((it) => {
			it.fillScope = key;
		});
	}

	/**
	 * Pure validation predicate used by onMerge. Returns the first present
	 * item that lies inside the bounding rect but is not in selectedKeys, or
	 * undefined when the selection forms a filled rectangle. Static so the
	 * regression test can pin both branches without instantiating the
	 * controller.
	 */
	public static _findUnselectedPresentInRect(
		items: PlaygroundItem[],
		selectedKeys: ReadonlySet<string>,
		minX: number,
		minY: number,
		maxX: number,
		maxY: number,
	): PlaygroundItem | undefined {
		return items.find(
			(it) =>
				it.present === true &&
				!selectedKeys.has(GridvisDynamicGrid._keyOf(it)) &&
				it.gridX >= minX &&
				it.gridX <= maxX &&
				it.gridY >= minY &&
				it.gridY <= maxY,
		);
	}

	public onMerge(_event: Event): void {
		const model = this._model();
		const selected = (model.getProperty("/selectedKeys") as string[]) ?? [];
		if (selected.length < 2) return;
		const items = this._items();
		const selectedItems = items.filter((it) =>
			selected.includes(GridvisDynamicGrid._keyOf(it)),
		);
		if (selectedItems.length < 2) return;

		let minX = Infinity;
		let minY = Infinity;
		let maxX = -Infinity;
		let maxY = -Infinity;
		for (const it of selectedItems) {
			if (it.gridX < minX) minX = it.gridX;
			if (it.gridY < minY) minY = it.gridY;
			if (it.gridX + it.spanX - 1 > maxX) maxX = it.gridX + it.spanX - 1;
			if (it.gridY + it.spanY - 1 > maxY) maxY = it.gridY + it.spanY - 1;
		}

		// Reject non-rectangular selections: every present cell inside the
		// bounding rect must be in the selection, otherwise the merge would
		// silently absorb unselected present items into the anchor's footprint.
		// The Merge button stays enabled (the check is cheap), but the press
		// surfaces an inline error and bails before mutating /items.
		const selectedKeys = new Set(selected);
		const offending = GridvisDynamicGrid._findUnselectedPresentInRect(
			items,
			selectedKeys,
			minX,
			minY,
			maxX,
			maxY,
		);
		if (offending) {
			const offendingKey = GridvisDynamicGrid._keyOf(offending);
			model.setProperty(
				"/mergeError",
				`Merge requires a rectangular selection. Cell "${offendingKey}" sits inside the bounding rectangle but was not selected.`,
			);
			return;
		}
		model.setProperty("/mergeError", "");

		const anchor = items.find((it) => it.gridX === minX && it.gridY === minY);
		if (!anchor) return;
		const anchorKey = GridvisDynamicGrid._keyOf(anchor);

		const next = items.map((it) => {
			const key = GridvisDynamicGrid._keyOf(it);
			if (key === anchorKey) {
				return {
					...it,
					spanX: maxX - minX + 1,
					spanY: maxY - minY + 1,
					present: true,
				};
			}
			if (it.gridX >= minX && it.gridX <= maxX && it.gridY >= minY && it.gridY <= maxY) {
				// Reset fillDirection to "None" so the absorbed cell does not
				// redistribute its row space against the anchor's footprint.
				return { ...it, present: false, spanX: 1, spanY: 1, fillDirection: "None" };
			}
			return it;
		});

		model.setProperty("/items", next);
		model.setProperty("/selectedKeys", [anchorKey]);
		model.setData(
			{
				selectedKeysDisplay: anchorKey,
				editor: {
					present: true,
					fillDirection: anchor.fillDirection,
					fillScope: anchor.fillScope,
				},
			},
			true,
		);
	}

	public onUnmerge(_event: Event): void {
		const model = this._model();
		model.setProperty("/mergeError", "");
		const selected = (model.getProperty("/selectedKeys") as string[]) ?? [];
		if (selected.length !== 1) return;
		const anchorKey = selected[0]!;
		const items = this._items();
		const anchor = items.find((it) => GridvisDynamicGrid._keyOf(it) === anchorKey);
		if (!anchor) return;

		const minX = anchor.gridX;
		const minY = anchor.gridY;
		const maxX = anchor.gridX + anchor.spanX - 1;
		const maxY = anchor.gridY + anchor.spanY - 1;

		const next = items.map((it) => {
			const key = GridvisDynamicGrid._keyOf(it);
			if (key === anchorKey) {
				return { ...it, spanX: 1, spanY: 1 };
			}
			if (
				!it.present &&
				it.gridX >= minX &&
				it.gridX <= maxX &&
				it.gridY >= minY &&
				it.gridY <= maxY
			) {
				return { ...it, present: true };
			}
			return it;
		});

		this._setItems(next);
	}
}
