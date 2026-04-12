import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./TablarItem" {
	/**
	 * Interface defining the settings object used in constructor calls
	 */
	interface $TablarItemSettings extends $ElementSettings {
		/**
		 * Unique key identifying this item
		 */
		key?: string | PropertyBindingInfo;

		/**
		 * 1-based column position in the grid
		 */
		column?: number | PropertyBindingInfo | `{${string}}`;

		/**
		 * 1-based row position in the grid
		 */
		row?: number | PropertyBindingInfo | `{${string}}`;

		/**
		 * Number of columns this item spans
		 */
		columnSpan?: number | PropertyBindingInfo | `{${string}}`;

		/**
		 * Number of rows this item spans
		 */
		rowSpan?: number | PropertyBindingInfo | `{${string}}`;

		/**
		 * Display title rendered in the cell
		 */
		title?: string | PropertyBindingInfo;

		/**
		 * Display subtitle rendered below the title
		 */
		subtitle?: string | PropertyBindingInfo;

		/**
		 * State string used for CSS class suffixing (e.g. "occupied", "empty")
		 */
		state?: string | PropertyBindingInfo;

		/**
		 * Item rotation in degrees (0, 90, 180, 270). Swaps columnSpan/rowSpan at 90/270.
		 */
		rotation?: number | PropertyBindingInfo | `{${string}}`;
		content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
	}

	export default interface TablarItem {
		// property: key

		/**
		 * Unique key identifying this item
		 */
		getKey(): string;

		/**
		 * Unique key identifying this item
		 */
		setKey(key: string): this;

		// property: column

		/**
		 * 1-based column position in the grid
		 */
		getColumn(): number;

		/**
		 * 1-based column position in the grid
		 */
		setColumn(column: number): this;

		// property: row

		/**
		 * 1-based row position in the grid
		 */
		getRow(): number;

		/**
		 * 1-based row position in the grid
		 */
		setRow(row: number): this;

		// property: columnSpan

		/**
		 * Number of columns this item spans
		 */
		getColumnSpan(): number;

		/**
		 * Number of columns this item spans
		 */
		setColumnSpan(columnSpan: number): this;

		// property: rowSpan

		/**
		 * Number of rows this item spans
		 */
		getRowSpan(): number;

		/**
		 * Number of rows this item spans
		 */
		setRowSpan(rowSpan: number): this;

		// property: title

		/**
		 * Display title rendered in the cell
		 */
		getTitle(): string;

		/**
		 * Display title rendered in the cell
		 */
		setTitle(title: string): this;

		// property: subtitle

		/**
		 * Display subtitle rendered below the title
		 */
		getSubtitle(): string;

		/**
		 * Display subtitle rendered below the title
		 */
		setSubtitle(subtitle: string): this;

		// property: state

		/**
		 * State string used for CSS class suffixing (e.g. "occupied", "empty")
		 */
		getState(): string;

		/**
		 * State string used for CSS class suffixing (e.g. "occupied", "empty")
		 */
		setState(state: string): this;

		// property: rotation

		/**
		 * Item rotation in degrees (0, 90, 180, 270). Swaps columnSpan/rowSpan at 90/270.
		 */
		getRotation(): number;

		/**
		 * Item rotation in degrees (0, 90, 180, 270). Swaps columnSpan/rowSpan at 90/270.
		 */
		setRotation(rotation: number): this;

		// aggregation: content
		getContent(): Control[];
		addContent(content: Control): this;
		insertContent(content: Control, index: number): this;
		removeContent(content: number | string | Control): Control | null;
		removeAllContent(): Control[];
		indexOfContent(content: Control): number;
		destroyContent(): this;
	}
}
