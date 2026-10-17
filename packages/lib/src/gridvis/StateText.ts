import Lib from "sap/ui/core/Lib";

const STATE_KEYS: Record<string, string> = {
	error: "GRIDVIS_STATE_ERROR",
	warning: "GRIDVIS_STATE_WARNING",
	success: "GRIDVIS_STATE_SUCCESS",
	information: "GRIDVIS_STATE_INFORMATION",
};

/**
 * Screen-reader text for a cell `state`. The four built-in lowercase states
 * use library texts; consumer-defined states are returned verbatim.
 * The bundle is looked up per call so locale changes apply.
 *
 * @namespace ui5.misc.util.gridvis
 */
export function getStateText(state: string): string {
	const key = Object.hasOwn(STATE_KEYS, state) ? STATE_KEYS[state] : undefined;
	return (key && Lib.getResourceBundleFor("ui5.misc.util")?.getText(key)) || state;
}
