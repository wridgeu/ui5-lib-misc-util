// Stryker ignorer: skips mutants in logging-only code. Under Node the Log
// stub is a no-op and `isLoggable` is false, so no test can observe them.
// The plain object is what `declareValuePlugin(PluginKind.Ignore, ...)` returns.

/** @import * as babel from "@babel/types" */
/** @param {babel.Node} node */
const isLogCall = (node) =>
	node.type === "CallExpression" &&
	node.callee.type === "MemberExpression" &&
	node.callee.object.type === "Identifier" &&
	node.callee.object.name === "Log";

/** @param {babel.Node} node */
const isTraceGuard = (node) =>
	node.type === "IfStatement" &&
	node.alternate === null &&
	node.test.type === "MemberExpression" &&
	node.test.property.type === "Identifier" &&
	node.test.property.name === "trace";

/** @param {babel.Node} node */
const isLogStatement = (node) => node.type === "ExpressionStatement" && isLogCall(node.expression);

/** `if (cond) { Log.x(...); }`: the condition only decides whether to log. */
/** @param {babel.Node} node */
const isLogOnlyIf = (node) =>
	node.type === "IfStatement" &&
	node.alternate === null &&
	(isLogStatement(node.consequent) ||
		(node.consequent.type === "BlockStatement" && node.consequent.body.every(isLogStatement)));

export const strykerPlugins = [
	{
		kind: "Ignore",
		name: "logging",
		value: {
			/** @param {{node: babel.Node}} path */
			shouldIgnore(path) {
				if (isLogCall(path.node)) return "Log output only";
				if (isTraceGuard(path.node) || isLogOnlyIf(path.node)) return "Logging-only block";
				return undefined;
			},
		},
	},
];
