import type Control from "sap/ui/core/Control";
import type Element from "sap/ui/core/Element";
import Fragment from "sap/ui/core/Fragment";
import ControllerExtension from "sap/ui/core/mvc/ControllerExtension";
import OverrideExecution from "sap/ui/core/mvc/OverrideExecution";
import type Context from "sap/ui/model/Context";

/**
 * Controller extension providing dialog event firing and fragment ID lookup.
 * Use via ControllerExtension.use() in any controller.
 *
 * @namespace ui5.misc.util.dialog
 * @since 0.1.0
 */
export default class DialogControllerExtension extends ControllerExtension {
	static readonly metadata = {
		methods: {
			onDialogOpened: {
				public: true,
				final: false,
				overrideExecution: OverrideExecution.After,
			},
			onDialogClosed: {
				public: true,
				final: false,
				overrideExecution: OverrideExecution.After,
			},
		},
	};

	static readonly overrides = {
		onExit: function (this: DialogControllerExtension) {
			// Cleanup hook
		},
	};

	/**
	 * Fires a custom event on the given control.
	 *
	 * @param control - The control to fire the event on
	 * @param settings - Event ID, parameters, and optional flags
	 */
	public fireDialogEvent(
		control: Control,
		settings: {
			eventId: string;
			parameters?: object;
			allowPreventDefault?: boolean;
			enableEventBubbling?: boolean;
		},
	): void {
		control.fireEvent(
			settings.eventId,
			settings.parameters,
			settings.allowPreventDefault,
			settings.enableEventBubbling,
		);
	}

	/**
	 * Fires a "CREATE" event with the given data payload.
	 *
	 * @param control - The control to fire the event on
	 * @param data - The creation data
	 */
	public fireCreateEvent(control: Control, data: object): void {
		this.fireDialogEvent(control, { eventId: "CREATE", parameters: { data } });
	}

	/**
	 * Fires a "SAVE" event with the binding context and updated fields.
	 *
	 * @param control - The control to fire the event on
	 * @param source - The binding context of the entity being saved
	 * @param updateFields - Object containing the updated field values
	 */
	public fireSaveEvent(
		control: Control,
		source: Context | null | undefined,
		updateFields: object,
	): void {
		this.fireDialogEvent(control, {
			eventId: "SAVE",
			parameters: { source, updateFields },
		});
	}

	/**
	 * Fires a "CANCEL" event.
	 *
	 * @param control - The control to fire the event on
	 */
	public fireCancelEvent(control: Control): void {
		this.fireDialogEvent(control, { eventId: "CANCEL" });
	}

	/**
	 * Fires a "DELETE" event with the binding context of the entity to delete.
	 *
	 * @param control - The control to fire the event on
	 * @param data - The binding context of the entity to delete
	 */
	public fireDeleteEvent(control: Control, data: Context | null | undefined): void {
		this.fireDialogEvent(control, { eventId: "DELETE", parameters: { data } });
	}

	/**
	 * Fires an "EDIT" event with the binding context of the entity to edit.
	 *
	 * @param control - The control to fire the event on
	 * @param data - The binding context of the entity to edit
	 */
	public fireEditEvent(control: Control, data: Context | null | undefined): void {
		this.fireDialogEvent(control, { eventId: "EDIT", parameters: { data } });
	}

	/**
	 * Looks up a control inside a loaded fragment by its local ID.
	 *
	 * @param fragmentId - The fragment-scoped ID prefix
	 * @param controlId - The local control ID (without fragment prefix)
	 * @returns The control or undefined if not found
	 */
	public fragmentById<T extends Element>(fragmentId: string, controlId: string): T | undefined {
		return Fragment.byId(fragmentId, controlId) as T | undefined;
	}

	/** Called after the dialog is opened. Override to add custom logic. */
	public onDialogOpened(): void {}
	/** Called after the dialog is closed. Override to add custom logic. */
	public onDialogClosed(): void {}
}
