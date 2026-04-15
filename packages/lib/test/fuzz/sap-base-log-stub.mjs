// Minimal stand-in for `sap/base/Log` used under plain Node.
//
// GridEngine consumes `Log.isLoggable(Log.Level.TRACE, ...)`, `Log.warning(...)`,
// and `Log.trace(...)`. `isLoggable` returns false so the engine's gated trace
// strings are never built under fuzz, which matters for throughput. Other
// level methods are stubbed in case future engine code reaches for them.

const Level = Object.freeze({ TRACE: 0, DEBUG: 1, INFO: 2, WARNING: 3, ERROR: 4, FATAL: 5 });
const noop = () => {};

const Log = {
	Level,
	isLoggable: () => false,
	trace: noop,
	debug: noop,
	info: noop,
	warning: noop,
	error: noop,
	fatal: noop,
};

export default Log;
