// Minimal stand-in for `sap/base/Log` used under plain Node.
//
// GridEngine consumes `Log.isLoggable(Log.Level.TRACE, ...)`, `Log.warning(...)`,
// and `Log.trace(...)`. `isLoggable` returns false so the engine's gated trace
// strings are never built under fuzz, which matters for throughput.

const Level = Object.freeze({ TRACE: 0 });
const noop = () => {};

const Log = {
	Level,
	isLoggable: () => false,
	trace: noop,
	debug: noop,
	error: noop,
	warning: noop,
};

export default Log;
