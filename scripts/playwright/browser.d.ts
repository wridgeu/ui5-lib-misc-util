interface AudioSpy {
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
interface Window {
	__webAudioSpy?: AudioSpy;
}

interface NavigationTarget {
	semanticObject: string;
	action: string;
	params?: Record<string, string>;
	appSpecificRoute?: string;
}

// OpenUI5 does not ship the SAPUI5 launchpad services.
declare namespace sap.ushell {
	const Container: {
		getServiceAsync(name: "Navigation"): Promise<{
			navigate(options: {
				target: Pick<NavigationTarget, "semanticObject" | "action">;
				params?: Record<string, string>;
				appSpecificRoute?: string;
			}): Promise<void>;
		}>;
	};
}

interface QUnitFailure {
	module: string;
	name: string;
	failed: number;
	total: number;
	assertions: { message: string; expected: string; actual: string; source: string }[];
}
interface QUnitSummary {
	completed: boolean;
	passed: number;
	failed: number;
	total: number;
	runtime: number;
	failures: QUnitFailure[];
}
interface QUnitHooks {
	log(
		callback: (details: {
			result: boolean;
			testId: string;
			expected?: unknown;
			actual?: unknown;
			source?: string;
			message?: string;
		}) => void,
	): void;
	testDone(
		callback: (details: Omit<QUnitFailure, "assertions"> & { testId: string }) => void,
	): void;
	done(callback: (details: Omit<QUnitSummary, "completed" | "failures">) => void): void;
}
declare var __pwQUnitResult: QUnitSummary | undefined;
declare var __pwQUnitHooked: boolean | undefined;
declare var QUnit: QUnitHooks | undefined;
