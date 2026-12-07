import type { Switch$ChangeEvent } from "sap/m/Switch";
import type { Select$ChangeEvent } from "sap/m/Select";
import type { InputBase$ChangeEvent } from "sap/m/InputBase";
import type Control from "sap/ui/core/Control";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { ListBase$ItemPressEvent } from "sap/m/ListBase";
import type FillDirection from "ui5/misc/util/spatial/dynamicgrid/FillDirection";
import type FillScope from "ui5/misc/util/spatial/dynamicgrid/FillScope";
import type DynamicGrid from "ui5/misc/util/spatial/dynamicgrid/DynamicGrid";
import type {
	DynamicGrid$ItemPressEvent,
	DynamicGrid$PlaceholderPressEvent,
} from "ui5/misc/util/spatial/dynamicgrid/DynamicGrid";
import BaseController from "./BaseController";

interface PlaygroundItem {
	gridX: number;
	gridY: number;
	spanX: number;
	spanY: number;
	present: boolean;
	fillDirection: FillDirection;
	fillScope: FillScope;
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
	gap: number;
	gridHeight: string;
	placeholderAccent: boolean;
	loadedPreset: string;
	loadedHint: string;
	/** Items clipped out of the grid by a smaller Columns/Rows value; merged back when it grows. */
	stash: PlaygroundItem[];
	selectedKeys: string[];
	selectedLabels: string[];
	/** Label of the cell that blocks a merge; the view formats it into the i18n message. */
	mergeError: string;
	invalidShown: boolean;
	editor: {
		present: boolean;
		fillDirection: FillDirection;
		fillScope: FillScope;
		title: string;
		subtitle: string;
		state: string;
		canUnmerge: boolean;
	};
}

const EDITOR_DEFAULTS: PlaygroundState["editor"] = {
	present: true,
	fillDirection: "Row",
	fillScope: "All",
	title: "",
	subtitle: "",
	state: "default",
	canUnmerge: false,
};

/**
 * @namespace demo.util.app.controller
 */
export default class GridvisDynamicGrid extends BaseController {
	public onInit(): void {
		const initial: PlaygroundState = {
			columns: 5,
			rows: 5,
			showPlaceholders: true,
			gap: 3,
			gridHeight: "400px",
			placeholderAccent: false,
			loadedPreset: "",
			loadedHint: "",
			stash: [],
			items: [],
			presets: [],
			selectedKeys: [],
			selectedLabels: [],
			mergeError: "",
			invalidShown: false,
			editor: { ...EDITOR_DEFAULTS },
		};
		const model = new JSONModel(initial);
		this.getView()!.setModel(model);

		// Manifest model; dataLoaded() also resolves after a failed load, which JSONModel logs itself.
		const presetsModel = this.getOwnerComponent().getModel("dynamicGridPresets") as JSONModel;
		void presetsModel.dataLoaded().then(() => {
			const presets = (presetsModel.getProperty("/presets") as Preset[] | undefined) ?? [];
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
					loadedPreset: first?.name ?? "",
					loadedHint: first?.hint ?? "",
				},
				true,
			);
		});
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
		this._deriveSelection();
	}

	private static _keyOf(item: PlaygroundItem): string {
		return `${item.gridX}-${item.gridY}`;
	}

	/** Human-readable cell name: the title (when set) plus the position, never the raw key alone. */
	private static _labelOf(item: PlaygroundItem): string {
		const pos = `(${item.gridX},${item.gridY})`;
		return item.title ? `${item.title} ${pos}` : pos;
	}

	/**
	 * Adds an absent `fillDirection: "None"` item for every position no item covers.
	 * A missing position defaults to Row fill, so the first cell added there would
	 * swallow its whole row; an absent None item keeps it a single placeholder.
	 */
	private static _seedAbsent(
		items: PlaygroundItem[],
		columns: number,
		rows: number,
	): PlaygroundItem[] {
		const covered = new Set<string>();
		for (const it of items) {
			for (let y = it.gridY; y < it.gridY + it.spanY; y++) {
				for (let x = it.gridX; x < it.gridX + it.spanX; x++) covered.add(`${x}-${y}`);
			}
		}
		const seeds: PlaygroundItem[] = [];
		for (let y = 1; y <= rows; y++) {
			for (let x = 1; x <= columns; x++) {
				if (covered.has(`${x}-${y}`)) continue;
				seeds.push({
					gridX: x,
					gridY: y,
					spanX: 1,
					spanY: 1,
					present: false,
					fillDirection: "None",
					fillScope: "All",
					title: "",
					subtitle: "",
					state: "default",
				});
			}
		}
		return [...items, ...seeds];
	}

	/** Shift, Ctrl and Cmd all toggle a cell in or out of the selection. */
	private static _isMultiSelect(
		browserEvent: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean } | undefined,
	): boolean {
		return (
			browserEvent?.shiftKey === true ||
			browserEvent?.ctrlKey === true ||
			browserEvent?.metaKey === true
		);
	}

	private _setSelection(keys: string[]): void {
		this._model().setProperty("/selectedKeys", keys);
		this._deriveSelection();
	}

	/** Recomputes the selection's display labels and whether Unmerge applies. */
	private _deriveSelection(): void {
		const model = this._model();
		const keys = (model.getProperty("/selectedKeys") as string[] | undefined) ?? [];
		const items = this._items();
		const selected = keys.map((k) => items.find((it) => GridvisDynamicGrid._keyOf(it) === k));
		model.setProperty(
			"/selectedLabels",
			keys.map((k, i) => {
				const it = selected[i];
				return it ? GridvisDynamicGrid._labelOf(it) : `(${k.replace("-", ",")})`;
			}),
		);
		const only = keys.length === 1 ? selected[0] : undefined;
		model.setProperty("/editor/canUnmerge", !!only && (only.spanX > 1 || only.spanY > 1));
	}

	/** Preset group header: the i18n text for the category, falling back to the raw key. */
	// Arrow property: the binding calls it unbound.
	public categoryGroup = (context: {
		getProperty: (path: string) => unknown;
	}): { key: string; text: string } => {
		const category = context.getProperty("category") as string;
		const i18n = this.getOwnerComponent().getModel("i18n") as ResourceModel;
		const text = i18n.getProperty(`dynamicgrid.category.${category}`) as string | null;
		return { key: category, text: text || category };
	};

	public onPresetPress(event: ListBase$ItemPressEvent): void {
		const ctx = event.getParameter("listItem")?.getBindingContext();
		if (!ctx) return;
		this._loadPreset(ctx.getObject() as Preset);
	}

	private _loadPreset(preset: Preset): void {
		const model = this._model();
		// Arrays must be set via setProperty (see onInit).
		model.setProperty(
			"/items",
			preset.items.map((it) => ({ ...it })),
		);
		this._setSelection([]);
		model.setProperty("/stash", []);
		model.setData(
			{
				columns: preset.cols,
				rows: preset.rows,
				loadedPreset: preset.name ?? "",
				loadedHint: preset.hint ?? "",
				mergeError: "",
				invalidShown: false,
				editor: { ...EDITOR_DEFAULTS },
			},
			true,
		);
	}

	public onDimChange(): void {
		const model = this._model();
		const columns = model.getProperty("/columns") as number;
		const rows = model.getProperty("/rows") as number;
		// Out-of-bounds items go to the stash with their original spans and come
		// back (re-clipped) when the grid grows again.
		const pool = [
			...this._items(),
			...((model.getProperty("/stash") as PlaygroundItem[] | undefined) ?? []),
		].map((it) => ({ ...it }));
		const fits = (it: PlaygroundItem): boolean => it.gridX <= columns && it.gridY <= rows;
		const items = pool.filter(fits);
		// Clip spans so they stay inside the new bounds.
		for (const it of items) {
			if (it.gridX + it.spanX - 1 > columns) it.spanX = columns - it.gridX + 1;
			if (it.gridY + it.spanY - 1 > rows) it.spanY = rows - it.gridY + 1;
		}
		model.setProperty(
			"/stash",
			pool.filter((it) => !fits(it)),
		);
		this._setItems(GridvisDynamicGrid._seedAbsent(items, columns, rows));
		this._setSelection([]);
	}

	public onReset(): void {
		const model = this._model();
		model.setProperty("/items", GridvisDynamicGrid._seedAbsent([], 5, 5));
		model.setProperty("/stash", []);
		this._setSelection([]);
		model.setData(
			{
				columns: 5,
				rows: 5,
				showPlaceholders: true,
				gap: 3,
				loadedPreset: "",
				loadedHint: "",
				mergeError: "",
				invalidShown: false,
				editor: { ...EDITOR_DEFAULTS },
			},
			true,
		);
	}

	public onItemPress(event: DynamicGrid$ItemPressEvent): void {
		const item = event.getParameter("item");
		if (!item) return;
		const key = item.getKey();
		const browserEvent = event.getParameter("browserEvent") as
			| { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }
			| undefined;
		const multi = GridvisDynamicGrid._isMultiSelect(browserEvent);

		const model = this._model();
		const current = (model.getProperty("/selectedKeys") as string[]) ?? [];
		let next: string[];
		if (multi) {
			next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
		} else {
			next = [key];
		}

		model.setProperty("/mergeError", "");
		this._select(next);
	}

	/** Selects `keys` and loads the first selected cell into the editor. */
	private _select(keys: string[]): void {
		const firstKey = keys[0];
		const firstItem = firstKey
			? this._items().find((it) => GridvisDynamicGrid._keyOf(it) === firstKey)
			: undefined;
		this._model().setData(
			{
				editor: firstItem
					? {
							present: firstItem.present,
							fillDirection: firstItem.fillDirection,
							fillScope: firstItem.fillScope,
							title: firstItem.title,
							subtitle: firstItem.subtitle,
							state: firstItem.state,
						}
					: { ...EDITOR_DEFAULTS },
			},
			true,
		);
		this._setSelection(keys);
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
		// Select the new cell so the editor never shows the absent item it replaced.
		this._select([key]);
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
			// An absent cell only shows the grey-hatched placeholder with
			// fillDirection "None"; the default "Row" would absorb it instead.
			if (!state) it.fillDirection = "None";
		});
		if (!state) {
			this._model().setProperty("/editor/fillDirection", "None");
		}
	}

	public onFillDirectionChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const key = selectedItem.getKey() as FillDirection;
		this._updateSelected((it) => {
			it.fillDirection = key;
		});
	}

	public onFillScopeChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const key = selectedItem.getKey() as FillScope;
		this._updateSelected((it) => {
			it.fillScope = key;
		});
	}

	public onTitleChange(event: InputBase$ChangeEvent): void {
		const value = event.getParameter("value") ?? "";
		this._updateSelected((it) => {
			it.title = value;
		});
	}

	public onSubtitleChange(event: InputBase$ChangeEvent): void {
		const value = event.getParameter("value") ?? "";
		this._updateSelected((it) => {
			it.subtitle = value;
		});
	}

	public onStateChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const key = selectedItem.getKey();
		this._updateSelected((it) => {
			it.state = key;
		});
	}

	/** Appends one out-of-range and one overlapping item; the library skips both and logs a warning. */
	public onInvalidInput(): void {
		const model = this._model();
		const columns = model.getProperty("/columns") as number;
		const items = this._items();
		const first = items.find((it) => it.present);
		const outOfRange: PlaygroundItem = {
			gridX: columns + 1,
			gridY: 1,
			spanX: 1,
			spanY: 1,
			present: true,
			fillDirection: "Row",
			fillScope: "All",
			title: "outside",
			subtitle: "",
			state: "default",
		};
		this._setItems([...items, outOfRange, ...(first ? [{ ...first, title: "overlap" }] : [])]);
		model.setProperty("/invalidShown", true);
	}

	public onHighContrastChange(event: Switch$ChangeEvent): void {
		const panel = this.byId("gridPanel") as Control | undefined;
		panel?.toggleStyleClass("demoHighContrastFocus", event.getParameter("state") === true);
	}

	private static _intersectsRect(
		it: PlaygroundItem,
		minX: number,
		minY: number,
		maxX: number,
		maxY: number,
	): boolean {
		return (
			it.gridX <= maxX &&
			it.gridX + it.spanX - 1 >= minX &&
			it.gridY <= maxY &&
			it.gridY + it.spanY - 1 >= minY
		);
	}

	// #region doc:dynamicgrid-merge
	public onMerge(): void {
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

		// Reject non-rectangular selections: every present item overlapping the
		// bounding rect must be in the selection, otherwise the merge would
		// overlap or absorb unselected present items.
		const selectedKeys = new Set(selected);
		const offending = items.find(
			(it) =>
				it.present &&
				!selectedKeys.has(GridvisDynamicGrid._keyOf(it)) &&
				GridvisDynamicGrid._intersectsRect(it, minX, minY, maxX, maxY),
		);
		if (offending) {
			model.setProperty("/mergeError", GridvisDynamicGrid._labelOf(offending));
			return;
		}

		const anchor = selectedItems.find(
			(it) => it.present && it.gridX === minX && it.gridY === minY,
		);
		if (!anchor) {
			const topLeft = items.find((it) => it.gridX === minX && it.gridY === minY);
			model.setProperty(
				"/mergeError",
				topLeft ? GridvisDynamicGrid._labelOf(topLeft) : `(${minX}, ${minY})`,
			);
			return;
		}
		model.setProperty("/mergeError", "");
		const anchorKey = GridvisDynamicGrid._keyOf(anchor);

		const next = items.map((it): PlaygroundItem => {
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
				// Reset to "None" so the slot stays a clean placeholder if the anchor is later unmerged;
				// while covered by the anchor, GridEngine ignores redundant absent rules on occupied cells.
				return { ...it, present: false, spanX: 1, spanY: 1, fillDirection: "None" };
			}
			return it;
		});

		model.setProperty("/selectedKeys", [anchorKey]);
		this._setItems(next);
		model.setData(
			{
				editor: {
					present: true,
					fillDirection: anchor.fillDirection,
					fillScope: anchor.fillScope,
				},
			},
			true,
		);
		// Merge just disabled itself; move focus to the merged cell instead of the next input.
		(this.byId("mainGrid") as DynamicGrid | undefined)
			?.getItems()
			.find((it) => it.getKey() === anchorKey)
			?.focus();
	}
	// #endregion doc:dynamicgrid-merge

	public onUnmerge(): void {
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

		const next = items.map((it): PlaygroundItem => {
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
