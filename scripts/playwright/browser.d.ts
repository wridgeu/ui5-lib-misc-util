interface Window {
	QUnit?: QUnit;
	__webAudioSpy?: import("./test-types").AudioSpy;
}

declare var __pwQUnitResult: import("./test-types").QUnitSummary | undefined;
declare var __pwQUnitHooked: boolean | undefined;

// The launchpad also exposes the module as a legacy global.
declare namespace sap.ushell {
	const Container: typeof import("sap/ushell/Container").default;
}
