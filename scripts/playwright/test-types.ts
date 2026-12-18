export interface AudioSpy {
	contextsCreated: number;
	contextsClosed: number;
	resumeCalls: number;
	masterGainValues: number[];
	oscillators: {
		type: OscillatorType;
		frequencies: number[];
		startCalls: number;
		stopCalls: number;
	}[];
	bufferSources: { duration: number; startCalls: number }[];
}

export interface NavigationTarget {
	semanticObject: string;
	action: string;
	params?: Record<string, string>;
	appSpecificRoute?: string;
}

export interface QUnitFailure extends Pick<
	QUnit.TestDoneDetails,
	"module" | "name" | "failed" | "total"
> {
	assertions: { message: string; expected: string; actual: string; source: string }[];
}

// UI5 ships QUnit 2.3.2. @types/qunit omits its event API.
export interface BrowserQUnit extends QUnit {
	on(
		event: "testEnd",
		callback: (test: {
			name: string;
			fullName: string[];
			status: string;
			assertions: unknown[];
			errors: { message?: string; expected?: unknown; actual?: unknown; stack?: string }[];
		}) => void,
	): void;
}

export interface QUnitSummary extends QUnit.DoneDetails {
	failures: QUnitFailure[];
}

declare global {
	interface Window {
		QUnit?: BrowserQUnit;
		__webAudioSpy?: AudioSpy;
	}

	var __pwQUnitResult: QUnitSummary | undefined;

	// The launchpad also exposes the module as a legacy global.
	namespace sap.ushell {
		const Container: typeof import("sap/ushell/Container").default;
	}
}
