/** @file Exercises the installed consumer with TypeScript's language server. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { hash } from "node:crypto";
import { once } from "node:events";
import { readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as ts from "typescript/ast";
import { API } from "typescript/sync";
import * as lsp from "vscode-languageserver-protocol/node";
import { inspectConsumer } from "./consumer-declarations.mjs";
import { killProcessTree } from "./run-server.mjs";

/** @import { Definition } from "./consumer-declarations.mjs" */

/**
 * An editor session over one freshly installed, immutable consumer project.
 * TypeScript's native file watcher can stall shutdown on Windows. The client
 * owns the workspace and verifies that all inputs stayed unchanged.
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
			textDocument: {
				definition: { linkSupport: true },
				signatureHelp: {
					signatureInformation: { documentationFormat: [lsp.MarkupKind.Markdown] },
				},
				hover: { contentFormat: [lsp.MarkupKind.Markdown] },
				completion: {
					completionItem: {
						documentationFormat: [lsp.MarkupKind.Markdown],
						resolveSupport: { properties: ["detail", "documentation"] },
					},
				},
			},
		},
	});
	await connection.sendNotification(lsp.InitializedNotification.type, {});
}

/**
 * TypeScript can return several overloads in any order. Match paths using
 * native path semantics since LSP URIs can change the drive letter's case.
 * @param {API} api
 * @param {(lsp.Location | lsp.LocationLink)[]} targets
 * @param {Definition} expected
 * @param {string} name
 */
function checkDefinition(api, targets, expected, name) {
	const starts = [];
	for (const target of targets) {
		const uri = "targetUri" in target ? target.targetUri : target.uri;
		if (relative(expected.file, fileURLToPath(uri)) !== "") continue;
		const range = "targetSelectionRange" in target ? target.targetSelectionRange : target.range;
		starts.push(range.start);
	}
	const message = `Go to Definition for ${name} in ${expected.file}`;
	if (expected.start) {
		assert.partialDeepStrictEqual(starts, [expected.start], message);
		return;
	}

	// TS 7 sometimes maps only an initializer or a parameter type. The cursor
	// must still land within the matching property or method.
	using lease = api.createSourceFile(expected.file, readFileSync(expected.file, "utf8"));
	const source = lease.sourceFile;
	assert.ok(
		starts.some(({ line, character }) => {
			const position = source.getPositionOfLineAndCharacter(line, character);
			const token = ts.getTokenAtPosition(source, position);
			const member = ts.findAncestor(
				token,
				(node) => ts.isMethodDeclaration(node) || ts.isPropertyAssignment(node),
			);
			return member?.name.getText() === name;
		}),
		message,
	);
}

/**
 * Ask for completions at the start of each identifier and inspect the details
 * displayed when the user selects the matching item.
 * @param {lsp.ProtocolConnection} connection
 * @param {string} uri
 * @param {ReturnType<typeof inspectConsumer>["usages"]} usages
 * @param {API} api
 */
async function checkIntelliSense(connection, uri, usages, api) {
	const textDocument = { uri };

	/** @param {lsp.Position} position */
	async function completionsAt(position) {
		const list = await connection.sendRequest(lsp.CompletionRequest.type, {
			textDocument,
			position,
		});
		assert.ok(list, "No completions at line " + (position.line + 1));
		return Array.isArray(list) ? list : list.items;
	}

	for (const { position, values } of usages.literals) {
		const items = await completionsAt(position);
		assert.deepEqual(
			new Set(items.map((item) => item.label)),
			values,
			"String completions at line " + (position.line + 1),
		);
	}

	for (const { name, position, description, argumentsStart, definition } of usages.members) {
		const params = { textDocument, position };
		const items = await completionsAt(position);
		// Optional members display a trailing "?" but are filtered by the property name.
		const item = items.find((candidate) => (candidate.filterText ?? candidate.label) === name);
		assert.ok(item, "Missing completion for " + name);
		const resolved = await connection.sendRequest(lsp.CompletionResolveRequest.type, item);
		// An alias can display the type under its original declaration name.
		assert.ok(resolved.detail, "Missing completion type for " + name);
		assert.ok(
			lsp.MarkupContent.is(resolved.documentation) &&
				resolved.documentation.value.includes(description),
			"Missing completion documentation for " + name,
		);
		const hover = await connection.sendRequest(lsp.HoverRequest.type, params);
		assert.ok(hover && lsp.MarkupContent.is(hover.contents), "Missing hover for " + name);
		assert.ok(
			hover.contents.value.includes(description),
			"Missing hover documentation for " + name,
		);
		// Completion may abbreviate a long object type that hover expands in full.
		// Match the declaration header. The compiler checks the actual type.
		const [header] = resolved.detail.split("\n", 1);
		assert.ok(
			header.trim() && hover.contents.value.includes(header),
			"Hover and completion declarations differ for " + name,
		);
		if (argumentsStart) {
			const help = await connection.sendRequest(lsp.SignatureHelpRequest.type, {
				textDocument,
				position: argumentsStart,
			});
			assert.ok(help?.signatures.length, "Missing signature help for " + name);
			for (const signature of help.signatures) {
				assert.ok(
					lsp.MarkupContent.is(signature.documentation) &&
						signature.documentation.value.trim(),
					"Missing signature documentation for " + signature.label,
				);
			}
		}

		const result = await connection.sendRequest(lsp.DefinitionRequest.type, params);
		assert.ok(result, "No editor definition for " + name);
		checkDefinition(api, Array.isArray(result) ? result : [result], definition, name);
	}
}

/**
 * Directory metadata changes also trigger fs.watch on Windows. Compare the
 * actual workspace contents, including added or removed files, instead.
 * @param {string} cwd
 */
function snapshotProject(cwd) {
	/** @type {Map<string, string>} */
	const files = new Map();
	for (const entry of readdirSync(cwd, { recursive: true, withFileTypes: true })) {
		const path = join(entry.parentPath, entry.name);
		if (entry.isFile()) files.set(path, hash("sha256", readFileSync(path)));
		if (entry.isSymbolicLink()) files.set(path, readlinkSync(path));
	}
	return files;
}

/**
 * Check declarations, completions, hovers and source navigation in a standalone app.
 * @param {string} cwd
 * @param {string} packageName
 * @param {string} tsc Path to the TypeScript compiler used to check the app.
 */
export async function checkConsumerEditor(cwd, packageName, tsc) {
	const inputs = snapshotProject(cwd);
	using api = new API({ cwd });
	const { file, text, usages } = inspectConsumer(cwd, packageName, api);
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
	const timeout = setTimeout(() => {
		console.error("TypeScript language server timed out", lastMessage, stderr);
		killProcessTree(server.pid);
	}, 60_000);
	try {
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
		await checkIntelliSense(connection, uri, usages, api);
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
		const after = snapshotProject(cwd);
		for (const path of new Set([...inputs.keys(), ...after.keys()])) {
			assert.equal(after.get(path), inputs.get(path), "Editor input changed: " + path);
		}
	} finally {
		clearTimeout(timeout);
		connection.dispose();
		if (server.exitCode === null && server.signalCode === null) killProcessTree(server.pid);
		await closed;
	}
}
