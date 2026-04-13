import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./BinVisSegment" {
	/**
	 * Interface defining the settings object used in constructor calls
	 */
	interface $BinVisSegmentSettings extends $ElementSettings {
		/**
		 * Unique key identifying this segment
		 */
		key?: string | PropertyBindingInfo;

		/**
		 * Display title rendered in the segment
		 */
		title?: string | PropertyBindingInfo;

		/**
		 * Display subtitle rendered below the title
		 */
		subtitle?: string | PropertyBindingInfo;

		/**
		 * State string used for CSS class suffixing (e.g. "full", "empty", "warning")
		 */
		state?: string | PropertyBindingInfo;
		content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
	}

	export default interface BinVisSegment {
		// property: key

		/**
		 * Gets current value of property "key".
		 *
		 * Unique key identifying this segment
		 *
		 * Default value is: ""
		 * @returns Value of property "key"
		 */
		getKey(): string;

		/**
		 * Sets a new value for property "key".
		 *
		 * Unique key identifying this segment
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: ""
		 * @param [key=""] New value for property "key"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setKey(key: string): this;

		// property: title

		/**
		 * Gets current value of property "title".
		 *
		 * Display title rendered in the segment
		 *
		 * Default value is: ""
		 * @returns Value of property "title"
		 */
		getTitle(): string;

		/**
		 * Sets a new value for property "title".
		 *
		 * Display title rendered in the segment
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: ""
		 * @param [title=""] New value for property "title"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setTitle(title: string): this;

		// property: subtitle

		/**
		 * Gets current value of property "subtitle".
		 *
		 * Display subtitle rendered below the title
		 *
		 * Default value is: ""
		 * @returns Value of property "subtitle"
		 */
		getSubtitle(): string;

		/**
		 * Sets a new value for property "subtitle".
		 *
		 * Display subtitle rendered below the title
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: ""
		 * @param [subtitle=""] New value for property "subtitle"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setSubtitle(subtitle: string): this;

		// property: state

		/**
		 * Gets current value of property "state".
		 *
		 * State string used for CSS class suffixing (e.g. "full", "empty", "warning")
		 *
		 * Default value is: ""
		 * @returns Value of property "state"
		 */
		getState(): string;

		/**
		 * Sets a new value for property "state".
		 *
		 * State string used for CSS class suffixing (e.g. "full", "empty", "warning")
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: ""
		 * @param [state=""] New value for property "state"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setState(state: string): this;

		// aggregation: content

		/**
		 * Gets content of aggregation "content".
		 */
		getContent(): Control[];

		/**
		 * Adds some content to the aggregation "content".
		 *
		 * @param content The content to add; if empty, nothing is inserted
		 * @returns Reference to "this" in order to allow method chaining
		 */
		addContent(content: Control): this;

		/**
		 * Inserts a content into the aggregation "content".
		 *
		 * @param content The content to insert; if empty, nothing is inserted
		 * @param index The "0"-based index the content should be inserted at; for
		 *              a negative value of "iIndex", the content is inserted at position 0; for a value
		 *              greater than the current size of the aggregation, the content is inserted at
		 *              the last position
		 * @returns Reference to "this" in order to allow method chaining
		 */
		insertContent(content: Control, index: number): this;

		/**
		 * Removes a content from the aggregation "content".
		 *
		 * @param content The content to remove or its index or id
		 * @returns The removed content or "null"
		 */
		removeContent(content: number | string | Control): Control | null;

		/**
		 * Removes all the controls from the aggregation "content".
		 * Additionally, it unregisters them from the hosting UIArea.
		 *
		 * @returns  An array of the removed elements (might be empty)
		 */
		removeAllContent(): Control[];

		/**
		 * Checks for the provided "sap.ui.core.Control" in the aggregation "content".
		 * and returns its index if found or -1 otherwise.
		 *
		 * @param content The content whose index is looked for
		 * @returns The index of the provided control in the aggregation if found, or -1 otherwise
		 */
		indexOfContent(content: Control): number;

		/**
		 * Destroys all the content in the aggregation "content".
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		destroyContent(): this;
	}
}
