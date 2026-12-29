/** @file Internal TextAlign-to-CSS mapping helper. @internal */
import type { TextAlign } from "sap/ui/core/library";

const CSS_TEXT_ALIGN: Record<string, string> = {
	Begin: "start",
	End: "end",
	Left: "left",
	Right: "right",
	Center: "center",
	Initial: "start",
} satisfies Record<TextAlign, string>;

/**
 * Maps a `sap.ui.core.TextAlign` value to a CSS `text-align` value. Begin/End
 * become logical start/end so the browser resolves RTL.
 *
 * @namespace ui5.misc.util.spatial
 * @internal
 */
export function toCssTextAlign(align: string): string {
	return Object.hasOwn(CSS_TEXT_ALIGN, align) ? CSS_TEXT_ALIGN[align] : CSS_TEXT_ALIGN.Initial;
}
