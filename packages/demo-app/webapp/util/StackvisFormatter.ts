import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import NumberFormat from "sap/ui/core/format/NumberFormat";
import { ValueState } from "sap/ui/core/library";
import { StackLimitMode } from "ui5/misc/util/library";
import {
	convertStackVolume,
	type StackLinearUnit,
	type StackSnapshot,
} from "ui5/misc/util/spatial/stack/StackHelper";

export interface FormattedStackMetrics {
	heightText: string;
	heightState: ValueState;
	volumeText: string;
	volumeState: ValueState;
	weightText: string;
	weightState: ValueState;
}

function getText(
	bundle: ResourceBundle | undefined,
	key: string,
	args: readonly string[],
	fallback: string,
): string {
	return bundle?.getText(key, [...args], true) ?? fallback;
}

/**
 * Formats a `StackSnapshot` into locale-aware KPI strings and semantic states
 * using OpenUI5 `NumberFormat`, `convertStackVolume`, and the app's `i18n` bundle.
 */
export function formatStackMetrics(
	snap: StackSnapshot,
	bundle?: ResourceBundle,
	linearUnit: StackLinearUnit = "mm",
	weightUnit = "kg",
): FormattedStackMetrics {
	const intFmt = NumberFormat.getFloatInstance({
		maxFractionDigits: 0,
		groupingEnabled: false,
	});
	const volFmt = NumberFormat.getFloatInstance({
		minFractionDigits: 2,
		maxFractionDigits: 2,
		groupingEnabled: false,
	});
	const pctFmt = NumberFormat.getPercentInstance({ maxFractionDigits: 0 });

	const loadH = intFmt.format(snap.totalHeight);
	const overallH = intFmt.format(snap.overallHeight);
	let heightText: string;
	if (snap.maxHeight > 0) {
		const maxH = intFmt.format(snap.maxHeight);
		heightText =
			snap.maxHeightMode === StackLimitMode.Total
				? getText(
						bundle,
						"stackvis.metricHeightWithTotalLimit",
						[loadH, overallH, linearUnit, maxH],
						`${loadH} / ${overallH} ${linearUnit} (Max ${maxH} ${linearUnit} total)`,
					)
				: getText(
						bundle,
						"stackvis.metricHeightWithLimit",
						[loadH, overallH, linearUnit, maxH],
						`${loadH} / ${overallH} ${linearUnit} (Max ${maxH} ${linearUnit})`,
					);
	} else {
		heightText = getText(
			bundle,
			"stackvis.metricHeight",
			[loadH, overallH, linearUnit],
			`${loadH} / ${overallH} ${linearUnit}`,
		);
	}

	const usedM3 = volFmt.format(convertStackVolume(snap.usedVolume, linearUnit, "m3"));
	const volumeText =
		snap.capacityVolume > 0
			? (() => {
					const capM3 = volFmt.format(
						convertStackVolume(snap.capacityVolume, linearUnit, "m3"),
					);
					const volPct =
						snap.volumeUtilization === null
							? ""
							: pctFmt.format(snap.volumeUtilization);
					return getText(
						bundle,
						"stackvis.metricVolumeWithCapacity",
						[usedM3, capM3, volPct],
						`${usedM3} / ${capM3} m³ (${volPct})`,
					);
				})()
			: getText(bundle, "stackvis.metricVolume", [usedM3], `${usedM3} m³`);

	const netW = intFmt.format(snap.netWeight);
	const grossW = intFmt.format(snap.grossWeight);
	const weightText =
		snap.maxWeight > 0
			? (() => {
					const maxW = intFmt.format(snap.maxWeight);
					const wPct =
						snap.weightUtilization === null
							? ""
							: pctFmt.format(snap.weightUtilization);
					return getText(
						bundle,
						"stackvis.metricWeightWithLimit",
						[netW, grossW, weightUnit, maxW, wPct],
						`${netW} / ${grossW} ${weightUnit} (Max ${maxW} ${weightUnit}, ${wPct})`,
					);
				})()
			: getText(
					bundle,
					"stackvis.metricWeight",
					[netW, grossW, weightUnit],
					`${netW} / ${grossW} ${weightUnit}`,
				);

	return {
		heightText,
		heightState: snap.exceedsMaxHeight
			? ValueState.Error
			: snap.maxHeight > 0
				? ValueState.Success
				: ValueState.None,
		volumeText,
		volumeState: snap.exceedsMaxVolume ? ValueState.Error : ValueState.None,
		weightText,
		weightState: snap.exceedsMaxWeight ? ValueState.Error : ValueState.None,
	};
}
