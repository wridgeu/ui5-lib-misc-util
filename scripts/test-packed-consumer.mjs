import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
	cpSync,
	existsSync,
	globSync,
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	watch,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { SourceMap } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as ts from "typescript/ast";
import { API } from "typescript/sync";
import * as lsp from "vscode-languageserver-protocol/node";
import { killProcessTree } from "./run-server.mjs";
import { npm, resolvePackageBin } from "./npm-workspace-env.mjs";
import { checkLibraryPack } from "./check-lib-pack.mjs";

const lib = resolve(import.meta.dirname, "../packages/lib");
const fixture = join(lib, "test", "consumer");
const manifest = JSON.parse(readFileSync(join(lib, "package.json"), "utf8"));
/** @type {{ compilerOptions: { types: string[] } }} */
const config = JSON.parse(readFileSync(join(fixture, "consumer.json"), "utf8"));

const tsc = resolvePackageBin("typescript", "tsc");
// Pin the current release so upstream updates do not silently change the CI matrix.
const current = "1.154.0";
const matrix = [
	["@openui5/types", manifest.devDependencies["@openui5/types"]],
	["@openui5/types", current],
	["@sapui5/types", current],
];

/**
 * @param {string} cwd
 * @param {string} tarball
 * @param {Record<string,string>} dependencies
 */
function install(cwd, tarball, dependencies) {
	mkdirSync(cwd);
	writeFileSync(
		join(cwd, "package.json"),
		JSON.stringify({
			name: "consumer",
			version: "1.0.0",
			private: true,
			dependencies: { ...dependencies, [manifest.name]: "file:../" + tarball },
		}),
	);
	npm(
		cwd,
		"install",
		"--ignore-scripts",
		"--no-audit",
		"--no-fund",
		"--prefer-offline",
		"--workspaces=false",
	);
}

/**
 * @param {string} cwd
 */
function checkAppBuild(cwd) {
	// A JavaScript app should be able to bundle the prebuilt library without a transpiler.
	mkdirSync(join(cwd, "webapp"));
	writeFileSync(
		join(cwd, "webapp/manifest.json"),
		JSON.stringify({
			"sap.app": {
				id: "consumer",
				type: "application",
				applicationVersion: { version: "1.0.0" },
			},
			"sap.ui5": { dependencies: { libs: { "ui5.misc.util": {} } } },
		}),
	);
	writeFileSync(
		join(cwd, "ui5.yaml"),
		[
			'specVersion: "4.0"',
			"metadata:",
			"  name: consumer",
			"type: application",
			"builder:",
			"  settings:",
			"    includeDependency: [ui5.misc.util]",
		].join("\n"),
	);
	const cliPath = resolvePackageBin("@ui5/cli", "ui5", lib);
	execFileSync(process.execPath, [cliPath, "build"], { cwd, stdio: "inherit" });
	for (const resource of [
		"library.js",
		"event/addEventDelegateOnce.js",
		"themes/sap_horizon/library.css",
	]) {
		const path = join("dist/resources/ui5/misc/util", resource);
		assert.deepEqual(readFileSync(join(cwd, path)), readFileSync(join(lib, path)), resource);
	}
}

/**
 * @param {string} cwd
 */
function checkNavigation(cwd) {
	const root = join(cwd, "node_modules", manifest.name);
	const types = join(root, "resources/ui5/misc/util");
	for (const declaration of globSync("**/*.d.ts", { cwd: types })) {
		if (declaration.endsWith(".gen.d.ts")) continue;
		const file = declaration + ".map";
		const path = join(types, file);
		const map = JSON.parse(readFileSync(path, "utf8"));
		const source = resolve(dirname(path), map.sourceRoot ?? "", map.sources[0]);
		const expected = resolve(root, "src", file.replace(/\.d\.ts\.map$/, ".ts"));
		assert.equal(source, expected, file);
		assert.ok(existsSync(source), source);
	}

	// Compute expected destinations independently of the editor's language server.
	const file = join(cwd, "consumer.ts");
	const text = readFileSync(file, "utf8");
	using api = new API({ cwd });
	const parsed = api.parseConfigFile(join(cwd, "tsconfig.json"));
	using program = api.createProgram(parsed.fileNames, parsed.options);
	const consumer = program.getSourceFile(file);
	assert.ok(consumer, "Missing consumer source file");
	const { checker } = program.getProject();
	const targets = [];
	for (const [symbol, module] of [
		["exportBlob", "barcode/Barcode.ts"],
		["addEventDelegateOnce", "event/addEventDelegateOnce.ts"],
		["open", "dialog/DialogManager.ts"],
	]) {
		const position = text.indexOf(symbol + "(");
		assert.ok(position >= 0, "Missing consumer call to " + symbol);
		/** @type {ts.CallExpression | undefined} */
		const call = ts.findAncestor(
			ts.getTokenAtPosition(consumer, position),
			ts.isCallExpression,
		);
		assert.ok(call, "Missing call expression for " + symbol);
		/** @type {ts.Declaration | undefined} */
		const declaration = checker.getResolvedSignature(call).declaration?.resolve();
		assert.ok(
			declaration &&
				(ts.isMethodDeclaration(declaration) ||
					ts.isFunctionDeclaration(declaration) ||
					ts.isMethodSignatureDeclaration(declaration)) &&
				declaration.name,
			"No named function or method for " + symbol,
		);
		const definition = declaration.getSourceFile();
		const { line, character } = definition.getLineAndCharacterOfPosition(
			declaration.name.getStart(),
		);
		const map = JSON.parse(readFileSync(definition.fileName + ".map", "utf8"));
		const entry = new SourceMap(map).findEntry(line, character);
		assert.ok(
			"originalSource" in entry && entry.originalSource,
			"No source location for " + symbol,
		);
		const source = resolve(
			dirname(definition.fileName),
			map.sourceRoot ?? "",
			entry.originalSource,
		);
		assert.equal(source, resolve(root, "src", module));
		const original = readFileSync(source, "utf8").split("\n")[entry.originalLine];
		assert.ok(original.startsWith(symbol, entry.originalColumn), symbol);
		targets.push({
			symbol,
			position: consumer.getLineAndCharacterOfPosition(position),
			source,
			start: { line: entry.originalLine, character: entry.originalColumn },
		});
	}
	return { file, text, targets };
}

/**
 * An editor session over one freshly installed, immutable consumer project.
 * TypeScript's native file watcher can stall shutdown on Windows. The client
 * takes responsibility for workspace updates instead. Settings never change,
 * and any file event invalidates the source-map comparison.
 *
 * @param {string} cwd
 * @param {lsp.ProtocolConnection} connection
 */
async function initializeEditorWorkspace(cwd, connection) {
	/** @type {Map<string, string>} */
	const subscriptions = new Map();
	connection.onRequest(lsp.RegistrationRequest.type, ({ registrations }) => {
		const unsupported = registrations.find(
			({ method }) =>
				method !== lsp.DidChangeConfigurationNotification.method &&
				method !== lsp.DidChangeWatchedFilesNotification.method,
		);
		if (unsupported) {
			throw new lsp.ResponseError(
				lsp.ErrorCodes.InvalidParams,
				"Unsupported workspace registration: " + unsupported.method,
			);
		}
		for (const { id, method } of registrations) subscriptions.set(id, method);
	});
	connection.onRequest(lsp.UnregistrationRequest.type, ({ unregisterations }) => {
		const unknown = unregisterations.find(({ id, method }) => subscriptions.get(id) !== method);
		if (unknown) {
			throw new lsp.ResponseError(
				lsp.ErrorCodes.InvalidParams,
				"Unknown workspace registration: " + unknown.id,
			);
		}
		for (const { id } of unregisterations) subscriptions.delete(id);
	});

	const rootUri = pathToFileURL(cwd).href;
	await connection.sendRequest(lsp.InitializeRequest.type, {
		processId: process.pid,
		rootUri,
		workspaceFolders: [{ uri: rootUri, name: "consumer" }],
		capabilities: {
			workspace: {
				didChangeConfiguration: { dynamicRegistration: true },
				didChangeWatchedFiles: { dynamicRegistration: true },
			},
			textDocument: { definition: { linkSupport: true } },
		},
	});
	await connection.sendNotification(lsp.InitializedNotification.type, {});
}

/**
 * @param {string} cwd
 * @param {ReturnType<typeof checkNavigation>} fixture
 */
async function checkEditorDefinitions(cwd, { file, text, targets }) {
	const server = spawn(
		process.execPath,
		[tsc, "--lsp", "--stdio", "--clientProcessId", String(process.pid)],
		{
			cwd,
			windowsHide: true,
		},
	);
	await once(server, "spawn");
	const closed = once(server, "close");
	let stderr = "";
	server.stderr.setEncoding("utf8").on("data", (chunk) => {
		stderr += chunk;
	});
	const connection = lsp.createProtocolConnection(server.stdout, server.stdin);
	// Reject pending requests if the server exits before replying.
	connection.onClose(() => connection.dispose());
	let lastMessage = "Connecting to TypeScript";
	let watcher;
	const timeout = setTimeout(() => {
		console.error("TypeScript language server timed out", lastMessage, stderr);
		killProcessTree(server.pid);
	}, 60_000);
	try {
		/** @type {Set<string>} */
		const changes = new Set();
		watcher = watch(cwd, { recursive: true }, (_event, name) => changes.add(name ?? cwd));
		watcher.on("error", (error) => changes.add(error.message));
		await connection.trace(lsp.Trace.Messages, {
			log: (message) => {
				lastMessage = message;
			},
		});
		connection.listen();
		await initializeEditorWorkspace(cwd, connection);
		const uri = pathToFileURL(file).href;
		await connection.sendNotification(lsp.DidOpenTextDocumentNotification.type, {
			textDocument: { uri, languageId: "typescript", version: 1, text },
		});
		for (const { symbol, position, source, start } of targets) {
			const result = await connection.sendRequest(lsp.DefinitionRequest.type, {
				textDocument: { uri },
				position,
			});
			assert.ok(result, "No editor definition for " + symbol);
			// The server can return multiple overloads in any order.
			const locations = (Array.isArray(result) ? result : [result]).map((target) => {
				const targetUri = "targetUri" in target ? target.targetUri : target.uri;
				const range =
					"targetSelectionRange" in target ? target.targetSelectionRange : target.range;
				return { file: relative(cwd, fileURLToPath(targetUri)), start: range.start };
			});
			assert.partialDeepStrictEqual(
				locations,
				[{ file: relative(cwd, source), start }],
				"Go to Definition: " + symbol,
			);
		}
		await connection.sendNotification(lsp.DidCloseTextDocumentNotification.type, {
			textDocument: { uri },
		});
		await connection.sendRequest(lsp.ShutdownRequest.type);
		await connection.sendNotification(lsp.ExitNotification.type);
		const [code] = await closed;
		// TS 7.1.2 reports cancellation even after acknowledging shutdown.
		if (code !== 1 || stderr.trim() !== "context canceled") {
			assert.equal(code, 0, stderr || "TypeScript language server failed");
		}
		assert.deepEqual(
			[...changes],
			[],
			"The installed project must stay unchanged during editor navigation",
		);
	} finally {
		watcher?.close();
		clearTimeout(timeout);
		connection.dispose();
		if (server.exitCode === null && server.signalCode === null) killProcessTree(server.pid);
		await closed;
	}
}

/**
 * @param {string} cwd
 * @param {string} tarball
 */
function checkDemo(cwd, tarball) {
	process.stdout.write("Checking the demo against the installed package\n");
	const demo = resolve(lib, "../demo-app");
	const { dependencies, devDependencies } = JSON.parse(
		readFileSync(join(demo, "package.json"), "utf8"),
	);
	install(cwd, tarball, { ...dependencies, "@openui5/types": devDependencies["@openui5/types"] });
	cpSync(join(demo, "webapp"), join(cwd, "webapp"), {
		recursive: true,
		filter: (path) => !["mockdata", "test-resources"].includes(basename(path)),
	});
	writeFileSync(
		join(cwd, "tsconfig.json"),
		JSON.stringify({
			compilerOptions: {
				...config.compilerOptions,
				types: [...config.compilerOptions.types, manifest.name],
				paths: { "demo/util/app/*": ["./webapp/*"] },
			},
			include: ["webapp/**/*.ts"],
		}),
	);
	execFileSync(process.execPath, [tsc, "-p", "tsconfig.json"], { cwd, stdio: "inherit" });
}

// Each install has its own node_modules outside the monorepo. Only the compiler and UI5 CLI are shared.
const temp = mkdtempSync(join(tmpdir(), "ui5-packed-consumer-"));
try {
	const pack = checkLibraryPack(temp);
	for (const [index, [framework, version]] of matrix.entries()) {
		assert.match(version, /^\d+\.\d+\.\d+$/, "Pin each tested UI5 version exactly.");
		const spec = framework + "@" + version;
		process.stdout.write("Checking " + pack.filename + " with " + spec + "\n");
		const cwd = join(temp, "project-" + index);
		install(cwd, pack.filename, { [framework]: version });
		copyFileSync(join(fixture, "consumer.ts"), join(cwd, "consumer.ts"));
		// Resolve the ambient modules through the installed package's types entry.
		const types = config.compilerOptions.types.map((name) =>
			name === "@openui5/types" ? framework : name,
		);
		// SAPUI5's sap.ui.vk declarations reference the global THREE namespace.
		if (framework === "@sapui5/types") types.push("three");
		writeFileSync(
			join(cwd, "tsconfig.json"),
			JSON.stringify({
				compilerOptions: { ...config.compilerOptions, types: [...types, manifest.name] },
				files: ["consumer.ts"],
			}),
		);
		execFileSync(process.execPath, [tsc, "-p", "tsconfig.json"], { cwd, stdio: "inherit" });
		await checkEditorDefinitions(cwd, checkNavigation(cwd));
		if (index === 0) {
			checkAppBuild(cwd);
		}
	}
	checkDemo(join(temp, "demo"), pack.filename);
} finally {
	rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
