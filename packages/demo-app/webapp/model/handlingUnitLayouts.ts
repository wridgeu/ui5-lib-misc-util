/**
 * Reset data for the V2 and V4 handling-unit grids. UI5 excludes server-side mockdata
 * from the built client. scripts/demo-layouts.test.mjs checks these projections against
 * the server fixtures, including parent order, without runtime requests for mock files.
 */

/** One unit's destination, captured before any await. */
export interface PackMove {
	key: string;
	parentKey: string;
	column: number;
	row: number;
}

const TRAY_KEY = "67ad5142-7848-415e-9855-28e03cbe8755";

/** Replay seeded boxes in parent order. Units without an assigned cell stay off the tray. */
export const SEED_MOVES: readonly PackMove[] = [
	{ key: "530156a9-481e-4477-af04-1a4d92b7a380", parentKey: TRAY_KEY, column: 1, row: 1 },
	{ key: "553d2068-9224-48c5-8f98-386531491221", parentKey: TRAY_KEY, column: 3, row: 1 },
	{ key: "14196db2-f553-4846-8d55-0d66767e2988", parentKey: TRAY_KEY, column: 5, row: 1 },
	{ key: "a9c321b5-4c37-4a68-a092-d296cb7bf58a", parentKey: TRAY_KEY, column: 1, row: 3 },
	{
		key: "c93264ec-5e8f-483e-a18c-7b4cfdf4e322",
		parentKey: "530156a9-481e-4477-af04-1a4d92b7a380",
		column: 1,
		row: 1,
	},
	{
		key: "1d3b127a-9612-4324-b961-c334cded3b70",
		parentKey: "530156a9-481e-4477-af04-1a4d92b7a380",
		column: 2,
		row: 1,
	},
	{
		key: "51843264-cbd4-4994-b56f-ad226183d5a4",
		parentKey: "530156a9-481e-4477-af04-1a4d92b7a380",
		column: 3,
		row: 1,
	},
	{
		key: "88429c15-c491-4de9-9dc8-8bb9d07b2408",
		parentKey: "c93264ec-5e8f-483e-a18c-7b4cfdf4e322",
		column: 1,
		row: 1,
	},
	{
		key: "9353eca5-7655-458d-b463-eacd174c7bab",
		parentKey: "c93264ec-5e8f-483e-a18c-7b4cfdf4e322",
		column: 2,
		row: 1,
	},
];

export interface Layout {
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
}

/** Layout the mock service starts with, keyed by tile title. */
export const ORIGINAL_LAYOUT: Readonly<Record<string, Layout>> = {
	"HU-1000001": { column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
	"HU-1000002": { column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
	"HU-1000003": { column: 4, row: 1, columnSpan: 1, rowSpan: 1 },
	"HU-1000004": { column: 1, row: 2, columnSpan: 2, rowSpan: 1 },
	"MAT-COFFEE-100": { column: 4, row: 2, columnSpan: 1, rowSpan: 1 },
};
