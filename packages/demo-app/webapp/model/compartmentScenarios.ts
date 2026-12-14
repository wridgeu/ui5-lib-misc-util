interface CompartmentGridItemData {
	key: string;
	logPos: number;
	columnSpan: number;
	rowSpan: number;
	title: string;
	subtitle: string;
	state: string;
}

interface CompartmentGridScenario {
	name: string;
	columns: number;
	rows: number;
	items: CompartmentGridItemData[];
}

export const DEFAULT_ITEMS: CompartmentGridItemData[] = [
	{
		key: "A",
		logPos: 11,
		columnSpan: 1,
		rowSpan: 1,
		title: "Bin A",
		subtitle: "Picked",
		state: "success",
	},
	{
		key: "B",
		logPos: 12,
		columnSpan: 1,
		rowSpan: 1,
		title: "Bin B",
		subtitle: "Empty",
		state: "",
	},
	{
		key: "C",
		logPos: 21,
		columnSpan: 1,
		rowSpan: 1,
		title: "Bin C",
		subtitle: "Reserved",
		state: "warning",
	},
	{
		key: "D",
		logPos: 22,
		columnSpan: 1,
		rowSpan: 1,
		title: "Bin D",
		subtitle: "Empty",
		state: "",
	},
];

export const SCENARIOS: CompartmentGridScenario[] = [
	{
		name: "Default 2x2 with states",
		columns: 2,
		rows: 2,
		items: DEFAULT_ITEMS,
	},
	{
		name: "3x3 plain",
		columns: 3,
		rows: 3,
		items: (() => {
			const rowLabels = ["A", "B", "C"];
			const segs: CompartmentGridItemData[] = [];
			for (let r = 1; r <= 3; r++) {
				for (let c = 1; c <= 3; c++) {
					segs.push({
						key: `${r}-${c}`,
						logPos: r * 10 + c,
						columnSpan: 1,
						rowSpan: 1,
						title: `${rowLabels[r - 1]}${c}`,
						subtitle: "",
						state: "",
					});
				}
			}
			return segs;
		})(),
	},
	{
		name: "Spanning top row",
		columns: 2,
		rows: 2,
		items: [
			{
				key: "top",
				logPos: 11,
				columnSpan: 2,
				rowSpan: 1,
				title: "Wide top",
				subtitle: "Spans 2 columns",
				state: "success",
			},
			{
				key: "bl",
				logPos: 21,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin A",
				subtitle: "Empty",
				state: "",
			},
			{
				key: "br",
				logPos: 22,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin B",
				subtitle: "Reserved",
				state: "warning",
			},
		],
	},
	{
		name: "Mixed states",
		columns: 2,
		rows: 2,
		items: [
			{
				key: "s1",
				logPos: 11,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin 1",
				subtitle: "Picked",
				state: "success",
			},
			{
				key: "s2",
				logPos: 12,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin 2",
				subtitle: "Near expiry",
				state: "warning",
			},
			{
				key: "s3",
				logPos: 21,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin 3",
				subtitle: "Damaged",
				state: "error",
			},
			{
				key: "s4",
				logPos: 22,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin 4",
				subtitle: "In transit",
				state: "information",
			},
		],
	},
	{
		name: "Sparse (placeholders visible)",
		columns: 2,
		rows: 2,
		items: [
			{
				key: "sp1",
				logPos: 11,
				columnSpan: 1,
				rowSpan: 1,
				title: "HU-A",
				subtitle: "Occupied",
				state: "success",
			},
			{
				key: "sp2",
				logPos: 22,
				columnSpan: 1,
				rowSpan: 1,
				title: "HU-D",
				subtitle: "Warning",
				state: "warning",
			},
		],
	},
	{
		name: "Custom states",
		columns: 2,
		rows: 2,
		items: [
			{
				key: "c1",
				logPos: 11,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin 1",
				subtitle: "picked",
				state: "picked",
			},
			{
				key: "c2",
				logPos: 12,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin 2",
				subtitle: "no CSS rule",
				state: "unstyled",
			},
			{
				key: "c3",
				logPos: 21,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin 3",
				subtitle: "success",
				state: "success",
			},
			{
				key: "c4",
				logPos: 22,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bin 4",
				subtitle: "",
				state: "",
			},
		],
	},
	{
		name: "Bad data (see console)",
		columns: 2,
		rows: 2,
		items: [
			{
				key: "b1",
				logPos: 11,
				columnSpan: 1,
				rowSpan: 1,
				title: "Valid",
				subtitle: "11",
				state: "success",
			},
			{
				key: "b2",
				logPos: 11,
				columnSpan: 1,
				rowSpan: 1,
				title: "Overlap",
				subtitle: "also 11",
				state: "warning",
			},
			{
				key: "b3",
				logPos: 5,
				columnSpan: 1,
				rowSpan: 1,
				title: "Bad logPos",
				subtitle: "5",
				state: "error",
			},
			{
				key: "b4",
				logPos: 99,
				columnSpan: 1,
				rowSpan: 1,
				title: "Out of range",
				subtitle: "99",
				state: "error",
			},
		],
	},
	{
		name: "Tall and wide (arrow navigation)",
		columns: 3,
		rows: 3,
		items: [
			{
				key: "t1",
				logPos: 11,
				columnSpan: 2,
				rowSpan: 2,
				title: "2x2",
				subtitle: "",
				state: "success",
			},
			{
				key: "t2",
				logPos: 13,
				columnSpan: 1,
				rowSpan: 2,
				title: "Tall",
				subtitle: "rowSpan 2",
				state: "information",
			},
			{
				key: "t3",
				logPos: 31,
				columnSpan: 1,
				rowSpan: 1,
				title: "C1",
				subtitle: "",
				state: "",
			},
			{
				key: "t4",
				logPos: 32,
				columnSpan: 1,
				rowSpan: 1,
				title: "C2",
				subtitle: "",
				state: "",
			},
			{
				key: "t5",
				logPos: 33,
				columnSpan: 1,
				rowSpan: 1,
				title: "C3",
				subtitle: "",
				state: "",
			},
		],
	},
];
