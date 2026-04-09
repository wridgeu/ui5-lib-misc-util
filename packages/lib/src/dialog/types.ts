import type BaseObject from "sap/ui/base/Object";
import type Element from "sap/ui/core/Element";
import type View from "sap/ui/core/mvc/View";
import type Context from "sap/ui/model/Context";

/** Configuration for a dialog fragment and its controller. */
export interface TDialogConfiguration {
	/** Fragment name relative to component namespace + fragmentBasePath */
	fragmentName: string;
	/** Controller name relative to component namespace + controllerBasePath (omit to use parent controller) */
	controllerName?: string;
	/** Events that trigger dialog close (default: ["afterClose"]) */
	closeEvents?: readonly string[] | string[];
	/** Cache mode: "destroy" recreates on each open, "reuse" caches and re-calls onData() */
	cacheMode?: "destroy" | "reuse";
	/** Where to call addDependent(): "rootView" (default), "control", or "none" */
	dependentTarget?: "rootView" | "control" | "none";
}

/** Optional overrides for DialogManager path resolution. */
export interface DialogManagerOptions {
	/** Path prefix for fragment resolution relative to component namespace (default: "view/dialogs") */
	fragmentBasePath?: string;
	/** Path prefix for controller resolution relative to component namespace (default: "controller/dialogs") */
	controllerBasePath?: string;
}

/** Properties passed to DialogManager.open() to configure and open a dialog. */
export interface DialogOpenProperties {
	/** Unique ID for this dialog instance */
	id: string;
	/** Root view for dependent management and ID scoping */
	rootView: View;
	/** Data to pass to the dialog controller's onData() */
	data?: object | Context | BaseObject | null;
	/** Dialog configuration */
	configuration: TDialogConfiguration;
	/** Control to dock a Popover/ResponsivePopover to */
	dockingControl?: Element;
}
