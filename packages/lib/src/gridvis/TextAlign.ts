/** @file Internal TextAlign-to-CSS mapping helper. @internal */
const CSS_TEXT_ALIGN: Record<string, string> = {
	Begin: "start",
	End: "end",
	Left: "left",
	Right: "right",
	Center: "center",
	Initial: "start",
};

/**
 * Maps a `sap.ui.core.TextAlign` value to a CSS `text-align` value. Begin/End
 * become logical start/end so the browser resolves RTL.
 *
 * @namespace ui5.misc.util.gridvis
 * @internal
 */
export function toCssTextAlign(align: string): string {
	return CSS_TEXT_ALIGN[align] ?? "start";
}
