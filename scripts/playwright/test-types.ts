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

export interface QUnitSummary extends QUnit.DoneDetails {
	completed: boolean;
	failures: QUnitFailure[];
}
