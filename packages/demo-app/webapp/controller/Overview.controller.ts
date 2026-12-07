import type { ListItemBase$PressEvent } from "sap/m/ListItemBase";
import type TypedJSONContext from "sap/ui/model/json/TypedJSONContext";
import BaseController from "./BaseController";

/**
 * Shape of each entry in `webapp/model/overview-tiles.json`, loaded into
 * the `tiles` TypedJSONModel via the model's `uri` in manifest.json. Bound by the
 * `<List>` in `Overview.view.xml`; press handler reads `target` to drive
 * routing.
 */
interface OverviewTile {
	title: string;
	description: string;
	/** Original technical wording, shown as the row tooltip. */
	technical: string;
	/** Matches the group filter of one `<List>` in the view. */
	group: string;
	needsMock: boolean;
	startHere: boolean;
	target: string;
}

interface OverviewTilesData {
	items: OverviewTile[];
}

/**
 * TypedJSONContext is a type-only refinement of the Context that
 * getBindingContext returns; casting unlocks the typed getProperty
 * signature so the path string is checked against `OverviewTile`'s keys.
 */
type TilesRowContext = TypedJSONContext<OverviewTilesData, `/items/${number}`>;

/**
 * @namespace demo.util.app.controller
 */
export default class Overview extends BaseController {
	public onNavTo(event: ListItemBase$PressEvent): void {
		const ctx = event.getSource().getBindingContext("tiles") as
			| TilesRowContext
			| null
			| undefined;
		if (!ctx) return;
		this.getRouter().navTo(ctx.getProperty("target"));
	}
}
