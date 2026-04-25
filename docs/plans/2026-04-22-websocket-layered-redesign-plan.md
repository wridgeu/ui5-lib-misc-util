---
status: completed
date: 2026-04-22
shipped_in: "#75"
related_spec: docs/specs/2026-04-22-websocket-layered-redesign-design.md
---

# WebSocket Layered Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split `WebSocketService` into a transport-only Layer 1 and a new opt-in `WebSocketActionRouter` Layer 2, replace the event facade with typed `attachX`/`detachX` wrappers on the service, expose retry settings via the constructor, and rebuild the demo around a layered raw-on-top / router-below layout with a failing-endpoint simulator.

**Architecture:** Two component-scoped objects. `WebSocketService` extends `EventProvider`, owns transport + retry, fires `message` for every frame with `{ data, pcpFields? }`. `WebSocketActionRouter` extends `BaseObject`, composes the service via constructor injection, attaches its own `message` listener for dispatch, exposes `registerAction`/`unregisterAction`/`sendAction`. PCP routes via custom header field (default `action`); plain routes via configurable `plainEncode`/`plainDecode` function pair (default `{ action, data }` JSON envelope). Hard cut, no shim.

**Tech Stack:** TypeScript ~6.0 strict, OpenUI5 1.127 baseline, QUnit + sinon + WDIO test runner, oxlint + oxfmt.

**Spec:** `docs/superpowers/specs/2026-04-22-websocket-layered-redesign-design.md`

**Branch:** Cut from `feat/websocket-spec-alignment-and-ux` (PR #75 branch) into `feat/websocket-layered-redesign`. Do not start until PR #75 is merged or stable.

---

## Phase 1: Library types

### Task 1: Reshape `types.ts`

**Files:**

- Modify: `packages/lib/src/websocket/types.ts`

- [ ] **Step 1.1: Replace the entire `types.ts` content**

Replace the file contents with the layered-API shape. `ParsedMessage` and `MessageParser` are deleted. `WebSocketMessageEventParameters` loses `parsed` and gains `pcpFields`. `WebSocketActionRouterOptions` is new. `ActionHandler` is kept (now used only by the router).

```ts
/** Configuration for the exponential backoff retry strategy. */
export interface RetryStrategySettings {
	/** Starting delay in ms before the first retry (default: 1000) */
	initialDelay?: number;
	/** Upper bound for the delay in ms (default: 16000) */
	maxDelay?: number;
	/** Maximum number of retry attempts before giving up (default: 10) */
	maxAttempts?: number;
	/** Maximum random jitter in ms added to each delay (default: 3000) */
	maxJitter?: number;
}

/**
 * Callback invoked when a registered action is received by
 * {@link WebSocketActionRouter}.
 *
 * @since 0.1.0
 */
export type ActionHandler = (data: unknown) => void;

/**
 * Configuration for {@link WebSocketActionRouter}. All fields are optional and
 * have sensible defaults (action header named `"action"`; plain-mode codec is
 * the JSON `{ action, data }` envelope).
 *
 * @since 0.1.0
 */
export interface WebSocketActionRouterOptions {
	/**
	 * Custom PCP header field that carries the routing key when the underlying
	 * socket is a SapPcpWebSocket. Default: `"action"`.
	 */
	pcpHeaderName?: string;
	/**
	 * Plain-mode body encoder. Receives the routing action plus the payload
	 * and returns the wire string. Default: `JSON.stringify({ action, data })`.
	 */
	plainEncode?: (action: string, data: unknown) => string;
	/**
	 * Plain-mode body decoder. Receives the raw frame body and returns the
	 * decoded routing key + payload, or `null` when the frame is not a routable
	 * envelope. Default: parses `{ action, data }` JSON envelope, returns
	 * `null` on parse failure or missing/non-string `action`.
	 */
	plainDecode?: (rawData: string) => { action: string; data: unknown } | null;
}

// ---------------------------------------------------------------------------
// WebSocketService event parameter types
// ---------------------------------------------------------------------------

/** Parameters of the `close` event fired by WebSocketService. */
export interface WebSocketCloseEventParameters {
	/** Close code reported by the underlying socket, or undefined on manual close. */
	code: number | undefined;
}

/**
 * Parameters of the `message` event fired by WebSocketService for **every**
 * inbound frame. The transport layer does not parse the body or inspect any
 * routing identifier; consumers wanting action dispatch should use
 * {@link WebSocketActionRouter}.
 */
export interface WebSocketMessageEventParameters {
	/** Raw message body as delivered by the underlying socket. */
	data: string;
	/**
	 * PCP custom header fields when the underlying socket is a
	 * {@link SapPcpWebSocket}; `undefined` on a plain `WebSocket`. Per PCP v1.0
	 * BNF, field values are always UTF-8 strings.
	 */
	pcpFields?: Record<string, string>;
}

/** Parameters of the `retryScheduled` event forwarded from RetryStrategy. */
export interface WebSocketRetryScheduledEventParameters {
	/** 1-based attempt counter for the retry that was just scheduled. */
	attempt: number;
	/** Delay in ms (including jitter) before the scheduled retry will run. */
	delay: number;
}

/** Parameters of the `retryMaxAttemptsReached` event forwarded from RetryStrategy. */
export interface WebSocketRetryMaxAttemptsReachedEventParameters {
	/** Total number of attempts made before giving up. */
	attempts: number;
}

/**
 * Event map for WebSocketService. The keys are the event names, the values are
 * the parameter shapes. This is the single source of truth for the typed
 * eventing surface used by the hand-written `attachX`/`detachX`/`fireX`
 * wrappers on WebSocketService; new events go here first.
 */
export interface WebSocketServiceEventMap {
	open: object;
	error: object;
	close: WebSocketCloseEventParameters;
	message: WebSocketMessageEventParameters;
	retryScheduled: WebSocketRetryScheduledEventParameters;
	retryMaxAttemptsReached: WebSocketRetryMaxAttemptsReachedEventParameters;
	retryReset: object;
}
```

- [ ] **Step 1.2: Verify the file compiles in isolation**

Run: `npx tsc --noEmit -p packages/lib/tsconfig.json`
Expected: errors only in `WebSocketService.ts`, `WebSocketEventFacade.ts`, and the test file (they import the now-deleted types). Do not fix yet; subsequent tasks rewrite those files.

- [ ] **Step 1.3: Commit**

```bash
git add packages/lib/src/websocket/types.ts
git commit -m "refactor(websocket): reshape types for layered API

- Drop ParsedMessage and MessageParser (no parser in transport layer)
- Reshape message event params: drop parsed, add pcpFields
- Add WebSocketActionRouterOptions interface
- Keep ActionHandler for the router

Step toward the WebSocketService / WebSocketActionRouter split.
Subsequent commits update the consumers; this commit intentionally
leaves WebSocketService.ts and tests broken."
```

---

## Phase 2: WebSocketService rewrite

### Task 2: Rewrite `WebSocketService.ts`

**Files:**

- Modify: `packages/lib/src/websocket/WebSocketService.ts` (full rewrite)
- Delete: `packages/lib/src/websocket/WebSocketEventFacade.ts`

This task is one large rewrite because the changes are intertwined: removing the action surface, adding the typed wrappers, reshaping `_onMessage`, and accepting `retrySettings` all touch the same file in ways that don't decompose cleanly into smaller TDD cycles. The test file is updated in Task 3.

- [ ] **Step 2.1: Replace the entire `WebSocketService.ts` file**

```ts
import Log from "sap/base/Log";
import type Event from "sap/ui/base/Event";
import EventProvider from "sap/ui/base/EventProvider";
import ReadyState from "sap/ui/core/ws/ReadyState";
import UI5WebSocket from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";
import type { WebSocket$CloseEvent, WebSocket$MessageEvent } from "sap/ui/core/ws/WebSocket";
import RetryStrategy from "./RetryStrategy";
import type {
	RetryStrategySettings,
	WebSocketCloseEventParameters,
	WebSocketMessageEventParameters,
	WebSocketRetryMaxAttemptsReachedEventParameters,
	WebSocketRetryScheduledEventParameters,
	WebSocketServiceEventMap,
} from "./types";

const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketService");

/**
 * Transport-only WebSocket service: open, send, close, retry, lifecycle
 * events. No action routing, no JSON parsing, no envelope assumptions.
 *
 * For action dispatch, compose with {@link WebSocketActionRouter}. The router
 * subscribes to this service's `message` event (which fires for every frame)
 * and runs its own dispatch logic on top.
 *
 * Eventing: each event in {@link WebSocketServiceEventMap} has a typed
 * `attachX` / `detachX` / `attachXOnce` / `fireX` wrapper. The inherited
 * `attachEvent` / `detachEvent` / `attachEventOnce` from EventProvider remain
 * available as untyped escape hatches.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class WebSocketService extends EventProvider {
	private _socket: UI5WebSocket | null = null;
	private _closed = false;
	private _connectionUrl = "";
	private _usePCP = false;
	private readonly _retryStrategy: RetryStrategy;

	/**
	 * @param retrySettings - Optional overrides for the internal
	 *   {@link RetryStrategy}. Forwarded to the strategy's constructor; defaults
	 *   are `initialDelay 1000`, `maxDelay 16000`, `maxAttempts 10`,
	 *   `maxJitter 3000`. Settings are constructor-time only and are not
	 *   reconfigurable mid-connection.
	 */
	constructor(retrySettings?: RetryStrategySettings) {
		super();
		this._retryStrategy = new RetryStrategy(retrySettings);

		// Forward retry events through this service. RetryStrategy's events are
		// untyped EventProvider events, so we cast the forwarded parameters to
		// the typed shapes declared in WebSocketServiceEventMap at this boundary.
		this._retryStrategy.attachEvent("scheduled", (event: Event) => {
			this.fireRetryScheduled(
				event.getParameters() as WebSocketRetryScheduledEventParameters,
			);
		});
		this._retryStrategy.attachEvent("maxAttemptsReached", (event: Event) => {
			this.fireRetryMaxAttemptsReached(
				event.getParameters() as WebSocketRetryMaxAttemptsReachedEventParameters,
			);
		});
		this._retryStrategy.attachEvent("reset", () => {
			this.fireRetryReset({});
		});
	}

	/**
	 * Establishes a WebSocket connection to the given URL.
	 * If a connection already exists, this method returns without creating a new one.
	 *
	 * @param url - The WebSocket server URL
	 * @param usePCP - When true, creates a SapPcpWebSocket instead of a plain WebSocket
	 *
	 * @example
	 * const ws = new WebSocketService();
	 * ws.setupConnection("/ws/notifications");
	 *
	 * // With SAP Push Channel Protocol
	 * ws.setupConnection("/sap/bc/apc/sap/my_channel", true);
	 */
	public setupConnection(url: string, usePCP?: boolean): void {
		if (this._socket !== null) {
			return;
		}

		this._closed = false;
		this._connectionUrl = url;
		this._usePCP = usePCP ?? false;

		try {
			if (usePCP) {
				this._socket = new SapPcpWebSocket(url, [SapPcpWebSocket.SUPPORTED_PROTOCOLS.v10]);
			} else {
				this._socket = new UI5WebSocket(url);
			}
		} catch (error) {
			logger.error(
				"WebSocketService.setupConnection: failed to create WebSocket",
				error instanceof Error ? error.message : String(error),
			);
			this._socket = null;
			return;
		}

		this._socket.attachOpen(this._onOpen, this);
		this._socket.attachError(this._onError, this);
		this._socket.attachClose(this._onClose, this);
		this._socket.attachMessage(this._onMessage, this);
	}

	/**
	 * Returns whether a socket connection is currently established (OPEN state).
	 */
	public isConnected(): boolean {
		if (this._socket === null) {
			return false;
		}
		return this._socket.getReadyState() === ReadyState.OPEN;
	}

	/**
	 * Sends a raw payload over the WebSocket connection.
	 *
	 * `pcpFields` is forwarded to {@link SapPcpWebSocket.send} when the
	 * underlying socket is a PCP one, letting callers attach their own PCP
	 * custom header fields alongside the mandatory `pcp-action` /
	 * `pcp-body-type` headers. Plain `WebSocket` has no header channel;
	 * passing `pcpFields` on a plain socket logs a warning and drops them
	 * (the payload is still sent).
	 *
	 * For action-routed sends, prefer {@link WebSocketActionRouter.sendAction}.
	 */
	public send(payload: string, pcpFields?: Record<string, string>): void {
		if (this._socket === null) {
			logger.warning("WebSocketService.send: no active connection");
			return;
		}
		if (pcpFields !== undefined) {
			if (this._socket instanceof SapPcpWebSocket) {
				this._socket.send(payload, pcpFields);
				return;
			}
			logger.warning(
				"WebSocketService.send: pcpFields ignored on a plain WebSocket (no header channel)",
			);
		}
		this._socket.send(payload);
	}

	/**
	 * Cancels any pending reconnect, closes the socket, and releases the reference.
	 */
	public close(): void {
		this._closed = true;
		this._retryStrategy.cancel();
		if (this._socket !== null) {
			this._socket.close();
			this._socket = null;
		}
	}

	override destroy(): void {
		this.close();
		this._retryStrategy.destroy();
		super.destroy();
	}

	// ---------------------------------------------------------------------------
	// Typed event wrappers. Hand-written; one set per event in
	// WebSocketServiceEventMap. Each delegates to the inherited EventProvider
	// methods with full type safety on the handler parameter.
	// ---------------------------------------------------------------------------

	public attachOpen(
		handler: (event: Event<WebSocketServiceEventMap["open"]>) => void,
		listener?: object,
	): this {
		this.attachEvent("open", handler, listener);
		return this;
	}
	public detachOpen(
		handler: (event: Event<WebSocketServiceEventMap["open"]>) => void,
		listener?: object,
	): this {
		this.detachEvent("open", handler, listener);
		return this;
	}
	public attachOpenOnce(
		handler: (event: Event<WebSocketServiceEventMap["open"]>) => void,
		listener?: object,
	): this {
		this.attachEventOnce("open", handler, listener);
		return this;
	}
	public fireOpen(params?: WebSocketServiceEventMap["open"]): boolean {
		return this.fireEvent("open", params);
	}

	public attachError(
		handler: (event: Event<WebSocketServiceEventMap["error"]>) => void,
		listener?: object,
	): this {
		this.attachEvent("error", handler, listener);
		return this;
	}
	public detachError(
		handler: (event: Event<WebSocketServiceEventMap["error"]>) => void,
		listener?: object,
	): this {
		this.detachEvent("error", handler, listener);
		return this;
	}
	public attachErrorOnce(
		handler: (event: Event<WebSocketServiceEventMap["error"]>) => void,
		listener?: object,
	): this {
		this.attachEventOnce("error", handler, listener);
		return this;
	}
	public fireError(params?: WebSocketServiceEventMap["error"]): boolean {
		return this.fireEvent("error", params);
	}

	public attachClose(
		handler: (event: Event<WebSocketCloseEventParameters>) => void,
		listener?: object,
	): this {
		this.attachEvent("close", handler, listener);
		return this;
	}
	public detachClose(
		handler: (event: Event<WebSocketCloseEventParameters>) => void,
		listener?: object,
	): this {
		this.detachEvent("close", handler, listener);
		return this;
	}
	public attachCloseOnce(
		handler: (event: Event<WebSocketCloseEventParameters>) => void,
		listener?: object,
	): this {
		this.attachEventOnce("close", handler, listener);
		return this;
	}
	public fireClose(params: WebSocketCloseEventParameters): boolean {
		return this.fireEvent("close", params);
	}

	public attachMessage(
		handler: (event: Event<WebSocketMessageEventParameters>) => void,
		listener?: object,
	): this {
		this.attachEvent("message", handler, listener);
		return this;
	}
	public detachMessage(
		handler: (event: Event<WebSocketMessageEventParameters>) => void,
		listener?: object,
	): this {
		this.detachEvent("message", handler, listener);
		return this;
	}
	public attachMessageOnce(
		handler: (event: Event<WebSocketMessageEventParameters>) => void,
		listener?: object,
	): this {
		this.attachEventOnce("message", handler, listener);
		return this;
	}
	public fireMessage(params: WebSocketMessageEventParameters): boolean {
		return this.fireEvent("message", params);
	}

	public attachRetryScheduled(
		handler: (event: Event<WebSocketRetryScheduledEventParameters>) => void,
		listener?: object,
	): this {
		this.attachEvent("retryScheduled", handler, listener);
		return this;
	}
	public detachRetryScheduled(
		handler: (event: Event<WebSocketRetryScheduledEventParameters>) => void,
		listener?: object,
	): this {
		this.detachEvent("retryScheduled", handler, listener);
		return this;
	}
	public attachRetryScheduledOnce(
		handler: (event: Event<WebSocketRetryScheduledEventParameters>) => void,
		listener?: object,
	): this {
		this.attachEventOnce("retryScheduled", handler, listener);
		return this;
	}
	public fireRetryScheduled(params: WebSocketRetryScheduledEventParameters): boolean {
		return this.fireEvent("retryScheduled", params);
	}

	public attachRetryReset(
		handler: (event: Event<WebSocketServiceEventMap["retryReset"]>) => void,
		listener?: object,
	): this {
		this.attachEvent("retryReset", handler, listener);
		return this;
	}
	public detachRetryReset(
		handler: (event: Event<WebSocketServiceEventMap["retryReset"]>) => void,
		listener?: object,
	): this {
		this.detachEvent("retryReset", handler, listener);
		return this;
	}
	public attachRetryResetOnce(
		handler: (event: Event<WebSocketServiceEventMap["retryReset"]>) => void,
		listener?: object,
	): this {
		this.attachEventOnce("retryReset", handler, listener);
		return this;
	}
	public fireRetryReset(params?: WebSocketServiceEventMap["retryReset"]): boolean {
		return this.fireEvent("retryReset", params);
	}

	public attachRetryMaxAttemptsReached(
		handler: (event: Event<WebSocketRetryMaxAttemptsReachedEventParameters>) => void,
		listener?: object,
	): this {
		this.attachEvent("retryMaxAttemptsReached", handler, listener);
		return this;
	}
	public detachRetryMaxAttemptsReached(
		handler: (event: Event<WebSocketRetryMaxAttemptsReachedEventParameters>) => void,
		listener?: object,
	): this {
		this.detachEvent("retryMaxAttemptsReached", handler, listener);
		return this;
	}
	public attachRetryMaxAttemptsReachedOnce(
		handler: (event: Event<WebSocketRetryMaxAttemptsReachedEventParameters>) => void,
		listener?: object,
	): this {
		this.attachEventOnce("retryMaxAttemptsReached", handler, listener);
		return this;
	}
	public fireRetryMaxAttemptsReached(
		params: WebSocketRetryMaxAttemptsReachedEventParameters,
	): boolean {
		return this.fireEvent("retryMaxAttemptsReached", params);
	}

	// ---------------------------------------------------------------------------
	// Internal socket event handlers
	// ---------------------------------------------------------------------------

	private _onOpen(): void {
		this.fireOpen({});
		this._retryStrategy.reset();
	}

	private _onError(): void {
		this.fireError({});
	}

	private _onClose(event: WebSocket$CloseEvent): void {
		this._socket = null;
		if (this._closed) {
			this.fireClose({ code: undefined });
			return;
		}
		const params = event.getParameters() as { code?: string };
		const code = params.code !== undefined ? Number(params.code) : undefined;
		this.fireClose({ code });

		if (code !== 1000) {
			const scheduled = this._retryStrategy.schedule(() => {
				if (this._closed) return;
				logger.info("WebSocketService: reconnect attempt");
				this._socket = null;
				this.setupConnection(this._connectionUrl, this._usePCP);
			});
			if (!scheduled) {
				logger.warning("WebSocketService: max reconnect attempts reached, giving up");
			}
		}
	}

	private _onMessage(event: WebSocket$MessageEvent): void {
		// Drop frames that arrive after close() / destroy(): the user has
		// signalled they no longer want events, the underlying socket may be
		// gone, and any downstream handler that calls back into send() would
		// fail. Gate on `_closed` (the user-intent signal set by close())
		// rather than on `_socket === null`, so unit tests that exercise
		// `_onMessage` directly without going through setupConnection() are
		// not blocked.
		if (this._closed) return;

		const params = event.getParameters() as {
			data?: string;
			pcpFields?: Record<string, string>;
		};
		this.fireMessage({ data: params.data ?? "", pcpFields: params.pcpFields });
	}
}
```

- [ ] **Step 2.2: Delete the event facade**

```bash
git rm packages/lib/src/websocket/WebSocketEventFacade.ts
```

- [ ] **Step 2.3: Verify the new service compiles**

Run: `npx tsc --noEmit -p packages/lib/tsconfig.json`
Expected: errors only in the test file (`WebSocketService.qunit.ts` references removed methods like `registerAction`, `setMessageParser`, etc.). The library source itself compiles clean.

- [ ] **Step 2.4: Commit**

```bash
git add packages/lib/src/websocket/WebSocketService.ts
git commit -m "refactor(websocket): rewrite WebSocketService as transport-only

Layer 1 of the layered redesign:
- Drop registerAction / unregisterAction / sendAction / setMessageParser
  / _defaultMessageParser / _actionRegistry / _messageParser. These move
  to the new WebSocketActionRouter (next commit).
- Reshape _onMessage to fire the message event for every inbound frame
  with { data, pcpFields? }; no parsing, no registry lookup, no
  swallowing of matched frames.
- Add retrySettings constructor parameter forwarded to RetryStrategy.
- Replace getEventingFacade()/WebSocketEventFacade with hand-written
  typed attachX / detachX / attachXOnce / fireX wrappers per event
  (open, error, close, message, retryScheduled, retryReset,
  retryMaxAttemptsReached).
- Delete WebSocketEventFacade.ts.

Tests are intentionally broken at this commit; Task 3 updates them."
```

---

### Task 3: Restructure `WebSocketService.qunit.ts`

**Files:**

- Modify: `packages/lib/test/qunit/websocket/WebSocketService.qunit.ts`

The current file has 12 QUnit modules. Several reference deleted APIs (`registerAction`, `setMessageParser`, `_defaultMessageParser`, `sendAction`) and must be deleted or replaced. Action-related tests move to the new router test file in Task 5; this task removes them from the service file and adds the new transport-level tests.

- [ ] **Step 3.1: Replace the entire `WebSocketService.qunit.ts` file**

```ts
import Event from "sap/ui/base/Event";
import type {
	WebSocket$CloseEvent,
	WebSocket$CloseEventParameters,
	WebSocket$MessageEvent,
} from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";

import WebSocketService from "ui5/misc/util/websocket/WebSocketService";

import type RetryStrategy from "ui5/misc/util/websocket/RetryStrategy";

// ---------------------------------------------------------------------------
// Typed accessor for private members used in tests. This makes the tests
// honest about poking at internals without scattering `as any` casts.
// ---------------------------------------------------------------------------

interface MockSocket {
	send: sinon.SinonSpy;
	close: sinon.SinonSpy;
}

interface WebSocketServiceInternals {
	_retryStrategy: RetryStrategy;
	_socket: MockSocket | null;
	_closed: boolean;
	_connectionUrl: string;
	_usePCP: boolean;
	_onOpen(): void;
	_onError(): void;
	_onClose(event: WebSocket$CloseEvent): void;
	_onMessage(event: WebSocket$MessageEvent): void;
}

const internals = (service: InstanceType<typeof WebSocketService>) =>
	service as unknown as WebSocketServiceInternals;

// Real sap.ui.base.Event instances, constructed with the service-under-test as
// the source. The one cast per helper is because UI5's WebSocket$*Event types
// narrow the source to sap/ui/core/ws/WebSocket, while our source here is the
// WebSocketService wrapper. _onClose/_onMessage never touch getSource(), so
// this is type-shape-only and never observed at runtime.
const makeCloseEvent = (
	source: WebSocketService,
	params: WebSocket$CloseEventParameters,
): WebSocket$CloseEvent => new Event("close", source, params) as unknown as WebSocket$CloseEvent;

// UI5's own SapPcpWebSocket$MessageEventParameters mis-types `pcpFields` as
// `string` (it is actually a key/value map). We use a narrower local shape so
// the tests can pass a realistic pcpFields object without fighting that bug.
interface TestMessageEventParameters {
	data?: string;
	pcpFields?: Record<string, string>;
}

const makeMessageEvent = (
	source: WebSocketService,
	params: TestMessageEventParameters,
): WebSocket$MessageEvent =>
	new Event("message", source, params) as unknown as WebSocket$MessageEvent;

// ============================================================
// Module: WebSocketService - constructor (retrySettings)
// ============================================================
QUnit.module("WebSocketService - constructor");

QUnit.test("default retry settings when no argument is passed", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const strategy = internals(service)._retryStrategy as unknown as {
			_initialDelay: number;
			_maxDelay: number;
			_maxAttempts: number;
			_maxJitter: number;
		};
		assert.strictEqual(strategy._initialDelay, 1000, "default initialDelay 1000");
		assert.strictEqual(strategy._maxDelay, 16000, "default maxDelay 16000");
		assert.strictEqual(strategy._maxAttempts, 10, "default maxAttempts 10");
		assert.strictEqual(strategy._maxJitter, 3000, "default maxJitter 3000");
	} finally {
		service.destroy();
	}
});

QUnit.test("custom retrySettings forwarded to RetryStrategy", (assert: Assert) => {
	const service = new WebSocketService({
		initialDelay: 250,
		maxDelay: 1000,
		maxAttempts: 2,
		maxJitter: 100,
	});
	try {
		const strategy = internals(service)._retryStrategy as unknown as {
			_initialDelay: number;
			_maxDelay: number;
			_maxAttempts: number;
			_maxJitter: number;
		};
		assert.strictEqual(strategy._initialDelay, 250);
		assert.strictEqual(strategy._maxDelay, 1000);
		assert.strictEqual(strategy._maxAttempts, 2);
		assert.strictEqual(strategy._maxJitter, 100);
	} finally {
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - setupConnection()
// ============================================================
QUnit.module("WebSocketService - setupConnection()");

QUnit.test("no-ops when a socket is already bound (idempotency guard)", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const fakeSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
		internals(service)._socket = fakeSocket;
		internals(service)._connectionUrl = "ws://first/";

		service.setupConnection("ws://second/");

		assert.strictEqual(internals(service)._socket, fakeSocket);
		assert.strictEqual(internals(service)._connectionUrl, "ws://first/");
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

QUnit.test("records the URL and PCP flag on the active session", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		service.setupConnection("ws://127.0.0.1:1/nonexistent", true);
		assert.strictEqual(internals(service)._connectionUrl, "ws://127.0.0.1:1/nonexistent");
		assert.strictEqual(internals(service)._usePCP, true);
		assert.strictEqual(internals(service)._closed, false);
		assert.notStrictEqual(internals(service)._socket, null);
	} finally {
		service.destroy();
	}
});

QUnit.test("usePCP defaults to false when omitted", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		service.setupConnection("ws://127.0.0.1:1/x");
		assert.strictEqual(internals(service)._usePCP, false);
	} finally {
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - isConnected
// ============================================================
QUnit.module("WebSocketService - isConnected");

QUnit.test("isConnected() returns false before setupConnection is called", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		assert.strictEqual(service.isConnected(), false);
	} finally {
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - destroy
// ============================================================
QUnit.module("WebSocketService - destroy");

QUnit.test("destroy() completes without error", (assert: Assert) => {
	assert.expect(0);
	const service = new WebSocketService();
	try {
		service.destroy();
	} catch (error) {
		assert.ok(false, `destroy threw: ${String(error)}`);
	}
});

// ============================================================
// Module: WebSocketService - typed event wrappers
// ============================================================
QUnit.module("WebSocketService - typed event wrappers");

QUnit.test("attachOpen/detachOpen/fireOpen round-trip", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachOpen(spy);
		service.fireOpen({});
		assert.ok(spy.calledOnce, "attached handler fired");
		service.detachOpen(spy);
		service.fireOpen({});
		assert.ok(spy.calledOnce, "detached handler did not fire again");
	} finally {
		service.destroy();
	}
});

QUnit.test("attachClose/fireClose carries typed parameters", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachClose(spy);
		service.fireClose({ code: 1006 });
		assert.ok(spy.calledOnce);
		const params = (spy.firstCall.args[0] as Event).getParameters() as { code: number };
		assert.strictEqual(params.code, 1006);
	} finally {
		service.destroy();
	}
});

QUnit.test("attachMessage/fireMessage carries typed parameters", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachMessage(spy);
		service.fireMessage({ data: "hello", pcpFields: { x: "y" } });
		assert.ok(spy.calledOnce);
		const params = (spy.firstCall.args[0] as Event).getParameters() as {
			data: string;
			pcpFields?: Record<string, string>;
		};
		assert.strictEqual(params.data, "hello");
		assert.deepEqual(params.pcpFields, { x: "y" });
	} finally {
		service.destroy();
	}
});

QUnit.test("attachOpenOnce fires exactly once", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachOpenOnce(spy);
		service.fireOpen({});
		service.fireOpen({});
		assert.strictEqual(spy.callCount, 1, "once-handler fired only on first emission");
	} finally {
		service.destroy();
	}
});

QUnit.test("attachX returns this for chaining", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const result = service.attachOpen(() => {}).attachClose(() => {});
		assert.strictEqual(result, service);
	} finally {
		service.destroy();
	}
});

QUnit.test("inherited attachEvent still works for string-keyed access", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachEvent("message", spy);
		service.fireMessage({ data: "via untyped path" });
		assert.ok(spy.calledOnce, "untyped attach reaches the same dispatcher");
	} finally {
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - internal handlers
// ============================================================
QUnit.module("WebSocketService - internal handlers");

QUnit.test(
	"_onOpen fires 'open' event and resets retry strategy",
	function (this: { stub: sinon.SinonStubStatic; spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const openSpy = this.spy();
			service.attachOpen(openSpy);
			const retryResetSpy = this.spy(internals(service)._retryStrategy, "reset");

			internals(service)._onOpen();

			assert.ok(openSpy.calledOnce, "'open' event fired");
			assert.ok(retryResetSpy.calledOnce, "retryStrategy.reset() called");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onError fires 'error' event",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const errorSpy = this.spy();
			service.attachError(errorSpy);

			internals(service)._onError();

			assert.ok(errorSpy.calledOnce, "'error' event fired");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onClose with code 1000 does NOT schedule retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const closeSpy = this.spy();
			service.attachClose(closeSpy);
			const scheduleSpy = this.spy(internals(service)._retryStrategy, "schedule");

			internals(service)._onClose(makeCloseEvent(service, { code: "1000" }));

			assert.ok(closeSpy.calledOnce, "'close' event fired");
			assert.strictEqual(
				(
					closeSpy.firstCall.args[0] as { getParameters(): { code: number } }
				).getParameters().code,
				1000,
			);
			assert.ok(scheduleSpy.notCalled, "retry.schedule NOT called for normal close");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onClose with abnormal code schedules retry",
	function (this: { stub: sinon.SinonStubStatic; spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const closeSpy = this.spy();
			service.attachClose(closeSpy);
			const scheduleSpy = this.stub(internals(service)._retryStrategy, "schedule").returns(
				true,
			);

			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));

			assert.ok(closeSpy.calledOnce);
			assert.ok(scheduleSpy.calledOnce, "retry.schedule called for abnormal close");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onClose after close() does not schedule retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			service.close();
			const scheduleSpy = this.spy(internals(service)._retryStrategy, "schedule");
			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));
			assert.ok(scheduleSpy.notCalled, "no retry scheduled after manual close()");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onMessage fires 'message' event for every frame (no filtering)",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const msgSpy = this.spy();
			service.attachMessage(msgSpy);

			internals(service)._onMessage(
				makeMessageEvent(service, { data: '{"action":"ANY","data":1}' }),
			);
			internals(service)._onMessage(makeMessageEvent(service, { data: "not-json" }));

			assert.strictEqual(msgSpy.callCount, 2, "every frame fires the message event");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onMessage forwards pcpFields when present",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const msgSpy = this.spy();
			service.attachMessage(msgSpy);

			internals(service)._onMessage(
				makeMessageEvent(service, {
					data: "raw body",
					pcpFields: { action: "PCP_ACTION", "x-trace": "abc" },
				}),
			);

			assert.ok(msgSpy.calledOnce);
			const params = (msgSpy.firstCall.args[0] as Event).getParameters() as {
				data: string;
				pcpFields?: Record<string, string>;
			};
			assert.strictEqual(params.data, "raw body");
			assert.deepEqual(params.pcpFields, { action: "PCP_ACTION", "x-trace": "abc" });
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onMessage omits pcpFields on a plain socket",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const msgSpy = this.spy();
			service.attachMessage(msgSpy);

			internals(service)._onMessage(makeMessageEvent(service, { data: "x" }));

			const params = (msgSpy.firstCall.args[0] as Event).getParameters() as {
				data: string;
				pcpFields?: Record<string, string>;
			};
			assert.strictEqual(params.pcpFields, undefined);
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onMessage drops frames that arrive after the user closed the service",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const msgSpy = this.spy();
			service.attachMessage(msgSpy);
			service.close();

			internals(service)._onMessage(makeMessageEvent(service, { data: "late" }));

			assert.ok(msgSpy.notCalled, "no 'message' event fired for late frame");
		} finally {
			service.destroy();
		}
	},
);

// ============================================================
// Module: WebSocketService - send()
// ============================================================
QUnit.module("WebSocketService - send()");

QUnit.test("send() without connection is a no-op (does not throw)", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		assert.expect(1);
		service.send("payload");
		assert.ok(true, "send() safely no-ops when socket is null");
	} finally {
		service.destroy();
	}
});

QUnit.test("send() delegates to underlying socket.send when connected", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
		internals(service)._socket = mockSocket;

		service.send("hello");

		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args[0], "hello");
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

QUnit.test("send() ignores pcpFields when socket is not a SapPcpWebSocket", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
		internals(service)._socket = mockSocket;

		service.send("hello", { action: "X" });

		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args.length, 1, "only one arg forwarded");
		assert.strictEqual(mockSocket.send.firstCall.args[0], "hello");
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

// Fake a PCP socket without opening a real connection: set the prototype to
// SapPcpWebSocket.prototype so `instanceof` succeeds on the branch under test
// while keeping `send` / `close` as spies.
function installFakePcpSocket(service: InstanceType<typeof WebSocketService>): MockSocket {
	const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
	Object.setPrototypeOf(mockSocket, SapPcpWebSocket.prototype);
	internals(service)._socket = mockSocket;
	return mockSocket;
}

QUnit.test("send() forwards pcpFields when socket is a SapPcpWebSocket", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const mockSocket = installFakePcpSocket(service);

		service.send("hello", { action: "X", extra: "y" });

		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args.length, 2);
		assert.strictEqual(mockSocket.send.firstCall.args[0], "hello");
		assert.deepEqual(mockSocket.send.firstCall.args[1], { action: "X", extra: "y" });
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - close()
// ============================================================
QUnit.module("WebSocketService - close()");

QUnit.test(
	"close() sets closed flag, cancels retry, and closes socket",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
			internals(service)._socket = mockSocket;
			const cancelSpy = this.spy(internals(service)._retryStrategy, "cancel");

			service.close();

			assert.strictEqual(internals(service)._closed, true);
			assert.ok(cancelSpy.calledOnce);
			assert.ok(mockSocket.close.calledOnce);
			assert.strictEqual(internals(service)._socket, null);
		} finally {
			service.destroy();
		}
	},
);

// ============================================================
// Module: WebSocketService - retry event forwarding
// ============================================================
QUnit.module("WebSocketService - retry event forwarding");

QUnit.test("retryStrategy 'scheduled' is forwarded as 'retryScheduled'", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachRetryScheduled(spy);
		internals(service)._retryStrategy.fireEvent("scheduled", { attempt: 2, delay: 500 });
		assert.ok(spy.calledOnce);
	} finally {
		service.destroy();
	}
});

QUnit.test("retryStrategy 'maxAttemptsReached' is forwarded", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachRetryMaxAttemptsReached(spy);
		internals(service)._retryStrategy.fireEvent("maxAttemptsReached", { attempts: 5 });
		assert.ok(spy.calledOnce);
	} finally {
		service.destroy();
	}
});

QUnit.test("retryStrategy 'reset' is forwarded as 'retryReset'", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachRetryReset(spy);
		internals(service)._retryStrategy.fireEvent("reset");
		assert.ok(spy.calledOnce);
	} finally {
		service.destroy();
	}
});
```

- [ ] **Step 3.2: Verify tests compile**

Run: `npx tsc --noEmit -p packages/lib/tsconfig.json`
Expected: clean (no errors).

- [ ] **Step 3.3: Verify tests pass**

Run: `npm run start:lib` in one terminal, then in another: open `http://localhost:8080/test-resources/ui5/misc/util/qunit/testsuite.qunit.html`. Confirm the `WebSocketService` test page is green. Or run the full suite via `npm test` (slower but headless).

Expected: WebSocketService tests pass; other suites unchanged.

- [ ] **Step 3.4: Commit**

```bash
git add packages/lib/test/qunit/websocket/WebSocketService.qunit.ts
git commit -m "test(websocket): restructure WebSocketService.qunit for transport-only API

- Drop tests for moved-to-router APIs (registerAction, sendAction,
  setMessageParser, _defaultMessageParser).
- Replace 'fires message only when no handler matches' tests with
  'fires for every frame' regression coverage.
- Add typed event wrapper module: round-trip on attachOpen/detachOpen,
  fireClose carries typed params, attachOpenOnce fires once,
  chainable returns, inherited attachEvent still reaches the
  dispatcher.
- Add constructor module: default RetryStrategy settings + custom
  retrySettings forwarded.
- _onMessage now forwards { data, pcpFields } verbatim; tests assert
  pcpFields propagation in PCP mode and absence in plain mode."
```

---

## Phase 3: WebSocketActionRouter

### Task 4: Create the router test file (RED)

**Files:**

- Create: `packages/lib/test/qunit/websocket/WebSocketActionRouter.qunit.ts`

Write the failing tests first. The implementation comes in Task 5.

- [ ] **Step 4.1: Create the test file**

```ts
import Event from "sap/ui/base/Event";
import type { WebSocket$MessageEvent } from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";

import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter, {
	defaultPlainDecode,
} from "ui5/misc/util/websocket/WebSocketActionRouter";

interface MockSocket {
	send: sinon.SinonSpy;
	close: sinon.SinonSpy;
}

interface WebSocketServiceInternals {
	_socket: MockSocket | null;
	_onMessage(event: WebSocket$MessageEvent): void;
}

const svcInternals = (service: InstanceType<typeof WebSocketService>) =>
	service as unknown as WebSocketServiceInternals;

interface TestMessageEventParameters {
	data?: string;
	pcpFields?: Record<string, string>;
}

const makeMessageEvent = (
	source: WebSocketService,
	params: TestMessageEventParameters,
): WebSocket$MessageEvent =>
	new Event("message", source, params) as unknown as WebSocket$MessageEvent;

function installFakePcpSocket(service: InstanceType<typeof WebSocketService>): MockSocket {
	const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
	Object.setPrototypeOf(mockSocket, SapPcpWebSocket.prototype);
	svcInternals(service)._socket = mockSocket;
	return mockSocket;
}

function installFakePlainSocket(service: InstanceType<typeof WebSocketService>): MockSocket {
	const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
	svcInternals(service)._socket = mockSocket;
	return mockSocket;
}

// ============================================================
// Module: WebSocketActionRouter - registry semantics
// ============================================================
QUnit.module("WebSocketActionRouter - registry");

QUnit.test("registerAction stores a handler", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("X", handler);
		// Drive a frame to confirm the handler is reachable.
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 1 }) }),
		);
		assert.ok(handler.calledOnce);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("unregisterAction removes the handler", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("X", handler);
		router.unregisterAction("X");
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 1 }) }),
		);
		assert.ok(handler.notCalled);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("re-registering the same action silently replaces", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const first = sinon.spy();
		const second = sinon.spy();
		router.registerAction("X", first);
		router.registerAction("X", second);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 1 }) }),
		);
		assert.ok(first.notCalled, "first handler is replaced");
		assert.ok(second.calledOnce, "second handler dispatches");
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("unregisterAction on unknown action does not throw", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		assert.expect(1);
		router.unregisterAction("nonexistent");
		assert.ok(true);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("registerAction accepts an empty action name", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "", data: 1 }) }),
		);
		assert.ok(handler.calledOnce);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("registerAction<T> narrows the handler parameter at compile time", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		interface OrderPayload {
			orderId: string;
			qty: number;
		}
		let received: OrderPayload | undefined;
		router.registerAction<OrderPayload>("ORDER_UPDATE", (data) => {
			received = { orderId: data.orderId, qty: data.qty };
		});
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: JSON.stringify({ action: "ORDER_UPDATE", data: { orderId: "42", qty: 7 } }),
			}),
		);
		assert.deepEqual(received, { orderId: "42", qty: 7 });
	} finally {
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - sendAction (PCP)
// ============================================================
QUnit.module("WebSocketActionRouter - sendAction (PCP)");

QUnit.test("emits action header and serialized body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const mockSocket = installFakePcpSocket(svc);
		router.sendAction("PING", { t: 42 });
		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args[0], JSON.stringify({ t: 42 }));
		assert.deepEqual(mockSocket.send.firstCall.args[1], { action: "PING" });
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("undefined data sends an empty body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const mockSocket = installFakePcpSocket(svc);
		router.sendAction("DISCONNECT");
		assert.strictEqual(mockSocket.send.firstCall.args[0], "");
		assert.deepEqual(mockSocket.send.firstCall.args[1], { action: "DISCONNECT" });
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("scalar payloads serialize correctly", (assert: Assert) => {
	const cases: [string, unknown, string][] = [
		["null", null, "null"],
		["number", 42, "42"],
		["boolean", true, "true"],
		["string", "hello", '"hello"'],
	];
	for (const [label, data, expected] of cases) {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const mockSocket = installFakePcpSocket(svc);
			router.sendAction("X", data);
			assert.strictEqual(
				mockSocket.send.firstCall.args[0],
				expected,
				`${label} serialises to ${expected}`,
			);
		} finally {
			svcInternals(svc)._socket = null;
			router.destroy();
			svc.destroy();
		}
	}
});

QUnit.test("custom pcpHeaderName is used", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc, { pcpHeaderName: "topic" });
	try {
		const mockSocket = installFakePcpSocket(svc);
		router.sendAction("orders.updated", { id: 1 });
		assert.deepEqual(mockSocket.send.firstCall.args[1], { topic: "orders.updated" });
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test(
	"catches JSON.stringify throws (circular data) and does not propagate",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const mockSocket = installFakePcpSocket(svc);
			const circular: Record<string, unknown> = { a: 1 };
			circular.self = circular;

			assert.expect(2);
			try {
				router.sendAction("X", circular);
				assert.ok(true, "stringify error swallowed");
			} catch {
				assert.ok(false, "stringify error must not propagate");
			}
			assert.ok(mockSocket.send.notCalled);
		} finally {
			svcInternals(svc)._socket = null;
			router.destroy();
			svc.destroy();
		}
	},
);

// ============================================================
// Module: WebSocketActionRouter - sendAction (plain)
// ============================================================
QUnit.module("WebSocketActionRouter - sendAction (plain)");

QUnit.test("wraps { action, data } in the frame body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const mockSocket = installFakePlainSocket(svc);
		router.sendAction("PING", { t: 42 });
		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args.length, 1);
		assert.deepEqual(JSON.parse(mockSocket.send.firstCall.args[0] as string), {
			action: "PING",
			data: { t: 42 },
		});
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("undefined data is elided from the envelope", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const mockSocket = installFakePlainSocket(svc);
		router.sendAction("DISCONNECT");
		assert.deepEqual(JSON.parse(mockSocket.send.firstCall.args[0] as string), {
			action: "DISCONNECT",
		});
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("custom plainEncode is used", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc, {
		plainEncode: (a, d) => `${a}|${JSON.stringify(d)}`,
	});
	try {
		const mockSocket = installFakePlainSocket(svc);
		router.sendAction("ORDER", { id: 1 });
		assert.strictEqual(mockSocket.send.firstCall.args[0], 'ORDER|{"id":1}');
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - dispatch (PCP receive)
// ============================================================
QUnit.module("WebSocketActionRouter - dispatch (PCP receive)");

QUnit.test("routes via pcpFields[headerName] with raw text body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("PCP_ACTION", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: "raw body text",
				pcpFields: { action: "PCP_ACTION" },
			}),
		);
		assert.ok(handler.calledOnce);
		assert.strictEqual(handler.firstCall.args[0], "raw body text");
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("JSON-parses PCP body when it looks like JSON", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("PCP_JSON", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: '{"foo":"bar","n":1}',
				pcpFields: { action: "PCP_JSON" },
			}),
		);
		assert.deepEqual(handler.firstCall.args[0], { foo: "bar", n: 1 });
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("empty PCP body yields undefined data", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("PCP_EMPTY", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: "", pcpFields: { action: "PCP_EMPTY" } }),
		);
		assert.strictEqual(handler.firstCall.args[0], undefined);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("scalar payloads round-trip through PCP body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("SCALAR", handler);
		const wirePairs: [string, unknown][] = [
			["null", null],
			["42", 42],
			["-3.14", -3.14],
			["0", 0],
			["true", true],
			["false", false],
			['"hello"', "hello"],
		];
		for (const [wire] of wirePairs) {
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: wire, pcpFields: { action: "SCALAR" } }),
			);
		}
		assert.strictEqual(handler.callCount, wirePairs.length);
		for (let i = 0; i < wirePairs.length; i++) {
			const [, expected] = wirePairs[i]!;
			assert.deepEqual(handler.getCall(i).args[0], expected);
		}
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test(
	"non-JSON body starting with JSON-start char falls back to raw text",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const handler = sinon.spy();
			router.registerAction("FALLBACK", handler);
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: "tuesday", pcpFields: { action: "FALLBACK" } }),
			);
			assert.strictEqual(handler.firstCall.args[0], "tuesday");
		} finally {
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.test("custom pcpHeaderName routes correctly", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc, { pcpHeaderName: "topic" });
	try {
		const handler = sinon.spy();
		router.registerAction("orders.updated", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: '{"id":1}',
				pcpFields: { topic: "orders.updated" },
			}),
		);
		assert.deepEqual(handler.firstCall.args[0], { id: 1 });
	} finally {
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - dispatch (plain receive)
// ============================================================
QUnit.module("WebSocketActionRouter - dispatch (plain receive)");

QUnit.test("routes from { action, data } envelope", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("MY_ACTION", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: JSON.stringify({ action: "MY_ACTION", data: { foo: "bar" } }),
			}),
		);
		assert.ok(handler.calledOnce);
		assert.deepEqual(handler.firstCall.args[0], { foo: "bar" });
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("falls through when envelope has no action", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("ANY", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ data: { x: 1 } }) }),
		);
		assert.ok(handler.notCalled);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("custom plainDecode is used", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc, {
		plainDecode: (raw) => {
			const idx = raw.indexOf("|");
			if (idx === -1) return null;
			return { action: raw.slice(0, idx), data: JSON.parse(raw.slice(idx + 1)) };
		},
	});
	try {
		const handler = sinon.spy();
		router.registerAction("ORDER", handler);
		svcInternals(svc)._onMessage(makeMessageEvent(svc, { data: 'ORDER|{"id":1}' }));
		assert.deepEqual(handler.firstCall.args[0], { id: 1 });
	} finally {
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - handler isolation
// ============================================================
QUnit.module("WebSocketActionRouter - handler isolation");

QUnit.test("a throwing handler does not propagate", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		router.registerAction("BAD", () => {
			throw new Error("intentional");
		});
		assert.expect(1);
		try {
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "BAD", data: 1 }) }),
			);
			assert.ok(true, "throwing handler does not surface");
		} catch {
			assert.ok(false, "throwing handler escaped router");
		}
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("subsequent frames still dispatch after a throwing handler", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		router.registerAction("BAD", () => {
			throw new Error("intentional");
		});
		const goodHandler = sinon.spy();
		router.registerAction("GOOD", goodHandler);

		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "BAD", data: 1 }) }),
		);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "GOOD", data: 2 }) }),
		);
		assert.ok(goodHandler.calledOnce);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - destroy
// ============================================================
QUnit.module("WebSocketActionRouter - destroy");

QUnit.test("destroy detaches the message listener", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("X", handler);
		router.destroy();
		// Frame after destroy must not dispatch.
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 1 }) }),
		);
		assert.ok(handler.notCalled);
	} finally {
		svc.destroy();
	}
});

QUnit.test("destroy is idempotent", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		assert.expect(0);
		router.destroy();
		router.destroy();
	} catch (err) {
		assert.ok(false, `second destroy threw: ${String(err)}`);
	} finally {
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - defaultPlainDecode
// ============================================================
QUnit.module("WebSocketActionRouter - defaultPlainDecode");

QUnit.test("parses the { action, data } envelope", (assert: Assert) => {
	const result = defaultPlainDecode(JSON.stringify({ action: "X", data: { ok: 1 } }));
	assert.deepEqual(result, { action: "X", data: { ok: 1 } });
});

QUnit.test("returns null when no action field is present", (assert: Assert) => {
	const result = defaultPlainDecode(JSON.stringify({ data: { foo: "bar" } }));
	assert.strictEqual(result, null);
});

QUnit.test("returns null when action is not a string", (assert: Assert) => {
	const result = defaultPlainDecode(JSON.stringify({ action: 42, data: { foo: "bar" } }));
	assert.strictEqual(result, null);
});

QUnit.test("returns null for invalid JSON", (assert: Assert) => {
	assert.strictEqual(defaultPlainDecode("{{{"), null);
});

QUnit.test("returns null for plain-text bodies without invoking JSON.parse", (assert: Assert) => {
	assert.strictEqual(defaultPlainDecode(""), null);
	assert.strictEqual(defaultPlainDecode("hello world"), null);
	assert.strictEqual(defaultPlainDecode("[1,2,3]"), null);
});

QUnit.test("envelope without data field yields undefined data", (assert: Assert) => {
	const result = defaultPlainDecode(JSON.stringify({ action: "X", extra: "present" }));
	assert.ok(result);
	assert.strictEqual(result?.action, "X");
	assert.strictEqual(result?.data, undefined);
});
```

- [ ] **Step 4.2: Verify the test file compiles (and fails to import the not-yet-created module)**

Run: `npx tsc --noEmit -p packages/lib/tsconfig.json`
Expected: errors on the import of `WebSocketActionRouter` because the module doesn't exist yet. This is the RED state for TDD.

- [ ] **Step 4.3: No commit yet.** Wait until Task 5 implements the module and tests turn green.

---

### Task 5: Implement `WebSocketActionRouter` (GREEN)

**Files:**

- Create: `packages/lib/src/websocket/WebSocketActionRouter.ts`

- [ ] **Step 5.1: Create the implementation file**

```ts
import Log from "sap/base/Log";
import type Event from "sap/ui/base/Event";
import BaseObject from "sap/ui/base/Object";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";
import type WebSocketService from "./WebSocketService";
import type {
	ActionHandler,
	WebSocketActionRouterOptions,
	WebSocketMessageEventParameters,
} from "./types";

const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketActionRouter");

/**
 * Opt-in action-routing facade composed on top of a {@link WebSocketService}.
 *
 * The router subscribes to the service's `message` event in its constructor
 * and runs its own dispatch logic on every inbound frame. It does not interpose
 * on the transport: consumers can attach additional `message` listeners on the
 * service directly to observe raw frames in parallel with router dispatch.
 *
 * Wire format defaults:
 * - PCP mode: routing key in the `action` PCP custom header field, payload in
 *   the body. Body is JSON-decoded when it begins with a JSON-value-start
 *   character; otherwise passed through as a raw string.
 * - Plain mode: `{ action, data }` JSON envelope in the body.
 *
 * Both defaults are configurable. The PCP header name is a single string
 * (default `"action"`); the plain-mode codec is a paired
 * `plainEncode` / `plainDecode` function pair.
 *
 * Action names are matched verbatim. No case folding, no whitespace
 * normalization. The empty string is a legal action name (PCP v1.0 spec
 * permits empty `field-value`). Re-registering the same name silently
 * replaces the previous handler.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class WebSocketActionRouter extends BaseObject {
	private readonly _service: WebSocketService;
	private readonly _headerName: string;
	private readonly _plainEncode: (action: string, data: unknown) => string;
	private readonly _plainDecode: (rawData: string) => { action: string; data: unknown } | null;
	private readonly _registry: Map<string, ActionHandler> = new Map();
	private readonly _onMessageBound: (event: Event<WebSocketMessageEventParameters>) => void;

	/**
	 * Composes the router with the given transport. Attaches the internal
	 * `message` listener immediately. Call {@link destroy} to detach it before
	 * destroying the service.
	 */
	constructor(service: WebSocketService, options?: WebSocketActionRouterOptions) {
		super();
		this._service = service;
		this._headerName = options?.pcpHeaderName ?? "action";
		this._plainEncode = options?.plainEncode ?? defaultPlainEncode;
		this._plainDecode = options?.plainDecode ?? defaultPlainDecode;
		this._onMessageBound = this._onMessage.bind(this);
		this._service.attachMessage(this._onMessageBound);
	}

	/**
	 * Registers a handler for the given action name. When an inbound frame's
	 * decoded action matches, the handler is invoked with the decoded payload.
	 * Re-registering the same name silently replaces the previous handler.
	 *
	 * The optional type parameter `T` narrows the handler's `data` parameter
	 * at the call site so callers do not have to cast the `unknown` payload
	 * inside the handler. It is a compile-time convenience; at runtime the
	 * data still comes straight from the wire, so callers are responsible for
	 * the shape they assert.
	 */
	public registerAction<T = unknown>(actionName: string, handler: (data: T) => void): void {
		this._registry.set(actionName, handler as ActionHandler);
	}

	/**
	 * Removes a previously registered action handler. No-op if the name is
	 * not registered.
	 */
	public unregisterAction(actionName: string): void {
		this._registry.delete(actionName);
	}

	/**
	 * Sends an action-routed frame. Picks the wire format based on the
	 * underlying socket type:
	 *
	 * - PCP mode: `data` is JSON-serialized into the body, `action` is emitted
	 *   as the configured PCP custom header field. `data === undefined` sends
	 *   an empty body.
	 * - Plain mode: the configured `plainEncode` produces the wire string
	 *   from `(action, data)`.
	 *
	 * `JSON.stringify` failures (PCP body or default plain encoder; or any
	 * custom encoder that throws) are caught and logged. The frame is
	 * dropped rather than thrown at the caller.
	 */
	public sendAction(action: string, data?: unknown): void {
		try {
			const internals = this._service as unknown as { _socket: unknown };
			if (internals._socket instanceof SapPcpWebSocket) {
				const body = data === undefined ? "" : JSON.stringify(data);
				this._service.send(body, { [this._headerName]: action });
				return;
			}
			this._service.send(this._plainEncode(action, data));
		} catch (error) {
			logger.error(
				`WebSocketActionRouter.sendAction: failed to encode frame for action "${action}"`,
				error instanceof Error ? error.message : String(error),
			);
		}
	}

	override destroy(): void {
		this._service.detachMessage(this._onMessageBound);
		this._registry.clear();
		super.destroy();
	}

	private _onMessage(event: Event<WebSocketMessageEventParameters>): void {
		const params = event.getParameters();
		const data = params.data;
		const pcpFields = params.pcpFields;

		let action: string | undefined;
		let payload: unknown;

		if (pcpFields !== undefined && typeof pcpFields[this._headerName] === "string") {
			action = pcpFields[this._headerName];
			payload = tryParseJsonBody(data);
		} else {
			const decoded = this._plainDecode(data);
			if (decoded !== null) {
				action = decoded.action;
				payload = decoded.data;
			}
		}

		if (action === undefined) return;
		const handler = this._registry.get(action);
		if (handler === undefined) return;

		// Isolate handler failures from the dispatch path: a throwing consumer
		// handler should not interrupt UI5's event machinery or prevent
		// sibling listeners from running on future frames.
		try {
			handler(payload);
		} catch (error) {
			logger.error(
				`WebSocketActionRouter: action handler for "${action}" threw`,
				error instanceof Error ? error.message : String(error),
			);
		}
	}
}

/**
 * Default plain-mode encoder: `JSON.stringify({ action, data })`. Exported so
 * consumers writing a custom encoder can delegate to it.
 *
 * @since 0.1.0
 */
export function defaultPlainEncode(action: string, data: unknown): string {
	return JSON.stringify({ action, data });
}

/**
 * Default plain-mode decoder: parses a `{ action, data }` JSON envelope from
 * the body. Returns `null` when the body is empty, doesn't start with `{`,
 * fails to parse as JSON, or has a missing/non-string `action` field.
 *
 * Exported so consumers writing a custom decoder can delegate to it for the
 * common case while overriding only specific shapes.
 *
 * @since 0.1.0
 */
export function defaultPlainDecode(rawData: string): { action: string; data: unknown } | null {
	if (rawData.length === 0 || rawData.charAt(0) !== "{") return null;
	try {
		const envelope = JSON.parse(rawData) as { action?: unknown; data?: unknown };
		if (typeof envelope.action !== "string") return null;
		return { action: envelope.action, data: envelope.data };
	} catch {
		return null;
	}
}

/**
 * Best-effort JSON decode for a PCP body. The body is either JSON (when the
 * sender used {@link WebSocketActionRouter.sendAction} with any `data`
 * argument, including JSON scalars such as `null`, numbers, booleans, and
 * strings) or an opaque text / base64 blob.
 *
 * We gate on the first character to keep the fast path free of thrown
 * exceptions for clearly non-JSON bodies, but the gate covers every character
 * that can legally start a JSON value per RFC 8259 §3 (`{ [ " t f n -` and
 * digits). Anything else is passed through as the raw string. False positives
 * (bodies like `"tuesday"` that start with `t` but aren't JSON) still pay a
 * single thrown exception and fall back to the raw text.
 */
function tryParseJsonBody(rawData: string): unknown {
	if (rawData.length === 0) return undefined;
	if (!startsWithJsonValue(rawData)) return rawData;
	try {
		return JSON.parse(rawData);
	} catch {
		return rawData;
	}
}

function startsWithJsonValue(s: string): boolean {
	const c = s.charAt(0);
	return (
		c === "{" ||
		c === "[" ||
		c === '"' ||
		c === "t" ||
		c === "f" ||
		c === "n" ||
		c === "-" ||
		(c >= "0" && c <= "9")
	);
}
```

- [ ] **Step 5.2: Register the test module in the suite**

Modify `packages/lib/test/qunit/testsuite.qunit.ts`. Add the new entry after the existing `websocket/WebSocketService` entry:

```ts
		"websocket/WebSocketActionRouter": {
			title: "QUnit Tests for ui5.misc.util.websocket.WebSocketActionRouter",
		},
```

The full neighbourhood after editing:

```ts
		"websocket/RetryStrategy": {
			title: "QUnit Tests for ui5.misc.util.websocket.RetryStrategy",
		},
		"websocket/WebSocketService": {
			title: "QUnit Tests for ui5.misc.util.websocket.WebSocketService",
		},
		"websocket/WebSocketActionRouter": {
			title: "QUnit Tests for ui5.misc.util.websocket.WebSocketActionRouter",
		},
```

- [ ] **Step 5.3: Verify everything compiles**

Run: `npx tsc --noEmit -p packages/lib/tsconfig.json`
Expected: clean.

- [ ] **Step 5.4: Verify router tests pass**

Run: `npm run start:lib` then open `http://localhost:8080/test-resources/ui5/misc/util/qunit/testsuite.qunit.html` and inspect the `WebSocketActionRouter` test page.

Expected: all router tests green; existing service + retry tests still green.

- [ ] **Step 5.5: Commit**

```bash
git add packages/lib/src/websocket/WebSocketActionRouter.ts \
        packages/lib/test/qunit/websocket/WebSocketActionRouter.qunit.ts \
        packages/lib/test/qunit/testsuite.qunit.ts
git commit -m "feat(websocket): add WebSocketActionRouter (Layer 2 facade)

Composes a WebSocketService and adds opt-in action dispatch on top of
the transport's message event:

- registerAction<T> / unregisterAction (Map-backed, verbatim matching,
  empty-action legal, silent replacement on re-register)
- sendAction picks PCP custom header + body in PCP mode, configurable
  plainEncode in plain mode (default JSON envelope)
- pcpHeaderName, plainEncode, plainDecode constructor options
- defaultPlainEncode / defaultPlainDecode exported for delegation
- destroy detaches the message listener and clears the registry
- Handler isolation: throws are logged, not propagated; sibling
  handlers and future frames continue dispatching.

PCP body decoder shared with the previous _defaultMessageParser via
tryParseJsonBody (moved out of WebSocketService)."
```

---

## Phase 4: Demo

### Task 6: Update demo `Component.ts`

**Files:**

- Modify: `packages/demo-app/webapp/Component.ts`

- [ ] **Step 6.1: Replace the file contents**

```ts
import type MessageProcessor from "sap/ui/core/message/MessageProcessor";
import UIComponent from "sap/ui/core/UIComponent";
import DialogManager from "ui5/misc/util/dialog/DialogManager";
import MessageHandler from "ui5/misc/util/messaging/MessageHandler";
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

/**
 * @namespace demo.util.app
 */
export default class Component extends UIComponent {
	private dialogManager!: DialogManager;
	private messageHandler!: MessageHandler;
	private messageBoxSequencer!: MessageBoxSequencer;
	private webSocketService!: WebSocketService;
	private webSocketActionRouter!: WebSocketActionRouter;

	public static metadata = {
		manifest: "json",
		interfaces: ["sap.ui.core.IAsyncContentCreation"],
	};

	public init(): void {
		super.init();
		this.dialogManager = new DialogManager(this, {
			fragmentBasePath: "view/dialogs",
			controllerBasePath: "controller/dialogs",
		});
		this.messageHandler = new MessageHandler();
		this.messageBoxSequencer = new MessageBoxSequencer();
		// Demo retry settings: short enough to make the failing-endpoint
		// simulator finish in a few seconds rather than the production-default
		// minute. Real applications instantiate WebSocketService() with no
		// arguments so the production defaults (initialDelay 1000,
		// maxDelay 16000, maxAttempts 10, maxJitter 3000) apply.
		this.webSocketService = new WebSocketService({
			initialDelay: 300,
			maxDelay: 1500,
			maxAttempts: 3,
			maxJitter: 200,
		});
		this.webSocketActionRouter = new WebSocketActionRouter(this.webSocketService);
		this.setModel(this.messageHandler.getMessageModel(), "message");
		this.messageHandler.attachToModel(this.getModel("v2") as unknown as MessageProcessor);
		this.messageHandler.attachToModel(this.getModel("v4") as unknown as MessageProcessor);
		this.getRouter().initialize();
	}

	public getDialogManager(): DialogManager {
		return this.dialogManager;
	}

	public getMessageHandler(): MessageHandler {
		return this.messageHandler;
	}

	public getMessageBoxSequencer(): MessageBoxSequencer {
		return this.messageBoxSequencer;
	}

	public getWebSocketService(): WebSocketService {
		return this.webSocketService;
	}

	public getWebSocketActionRouter(): WebSocketActionRouter {
		return this.webSocketActionRouter;
	}

	public exit(): void {
		this.dialogManager.destroy();
		this.messageHandler.destroy();
		this.messageBoxSequencer.destroy();
		// Destroy the router before the service so its message listener
		// detaches cleanly; otherwise the service's destroy would tear down
		// the EventProvider while the listener is still subscribed.
		this.webSocketActionRouter.destroy();
		this.webSocketService.destroy();
	}
}
```

- [ ] **Step 6.2: Verify demo compiles**

Run: `npx tsc --noEmit -p packages/demo-app/tsconfig.json`
Expected: errors only in `WebSocketDemo.controller.ts` (it still uses the old API). Will be fixed in Task 9.

- [ ] **Step 6.3: Commit**

```bash
git add packages/demo-app/webapp/Component.ts
git commit -m "feat(demo-app): instantiate WebSocketActionRouter in Component

- Wire demo retry settings (300/1500ms/3 attempts/200ms jitter) so the
  failing-endpoint simulator finishes in seconds.
- Expose getWebSocketActionRouter() alongside getWebSocketService().
- Destroy the router before the service in exit() so the message
  listener detaches cleanly."
```

---

### Task 7: Add the failing endpoint mock route

**Files:**

- Create: `packages/demo-app/wsmock/wsdata/notifications-broken.ts`
- Modify: `packages/demo-app/ui5.yaml`

- [ ] **Step 7.1: Create the broken handler**

```ts
import type { WSHandler } from "../types.ts";

/**
 * Demo handler wired at `/ws/notifications-broken`.
 *
 * Terminates the socket immediately on connect. The client observes close
 * code 1006, RetryStrategy schedules a reconnect, and the cycle repeats
 * until `maxAttempts` is reached. The WebSocket demo view uses this route
 * to drive the retry strategy to exhaustion in a few seconds and surface
 * the `retryMaxAttemptsReached` event in the UI.
 */
const handler: WSHandler = {
	onConnect: (ctx) => {
		ctx.log.info("notifications-broken: terminating immediately to drive retry exhaustion");
		ctx.terminate();
	},
};

export default handler;
```

- [ ] **Step 7.2: Add the route to `ui5.yaml`**

Modify `packages/demo-app/ui5.yaml`. Add the new entry to the `routes:` list of the `ui5-middleware-ws-mock` block:

```yaml
- name: ui5-middleware-ws-mock
  afterMiddleware: sap-fe-mockserver
  configuration:
      routes:
          - mountPath: /ws/notifications
            handler: ./wsmock/wsdata/notifications.ts
          - mountPath: /ws/notifications-broken
            handler: ./wsmock/wsdata/notifications-broken.ts
```

- [ ] **Step 7.3: Smoke test the new route**

Run: `npm start` (in `packages/demo-app`). Open browser DevTools and execute:

```js
const ws = new WebSocket("ws://localhost:8080/ws/notifications-broken");
ws.onclose = (e) => console.log("close", e.code);
```

Expected: `close 1006` logged within ~1s. Server log shows `notifications-broken: terminating immediately to drive retry exhaustion`.

Stop the dev server.

- [ ] **Step 7.4: Commit**

```bash
git add packages/demo-app/wsmock/wsdata/notifications-broken.ts \
        packages/demo-app/ui5.yaml
git commit -m "feat(demo-app): add failing wsmock route for retry simulator

/ws/notifications-broken terminates immediately on connect (close
code 1006). Combined with the demo's reduced retry settings, this
drives the WebSocketService.RetryStrategy to maxAttemptsReached in
~3-5 seconds so the demo view can surface the exhausted state."
```

---

### Task 8: Add i18n strings

**Files:**

- Modify: `packages/demo-app/webapp/i18n/i18n.properties`

- [ ] **Step 8.1: Replace the `websocket.*` block**

Locate the `websocket.*` block in `i18n.properties` (currently lines 81-101). Replace it with the expanded block:

```properties
websocket.itemTitle=WebSocket
websocket.itemDesc=Layered WebSocket: transport (Layer 1) + action router (Layer 2)
websocket.pageTitle=WebSocket Module Demo
websocket.header=WebSocket Demo
websocket.intro=Demonstrates the layered WebSocket API. Layer 1 (raw transport) sits on top; Layer 2 (action router) below. Both share the same connection. Use the failing-endpoint button to drive the retry strategy to exhaustion; use Reconnect to start fresh.
websocket.connectionPanel=Connection
websocket.statusLabel=Status
websocket.usePcpLabel=Use PCP (v10.pcp.sap.com)
websocket.connectButton=Connect
websocket.disconnectButton=Disconnect
websocket.connectFailingButton=Connect to failing endpoint
websocket.reconnectButton=Reconnect
websocket.retryStatus=Retry
websocket.rawPanel=Layer 1 · Raw transport
websocket.rawIntro=Calls service.send(payload, pcpFields?) directly. Receives every inbound frame via the message event with no parsing.
websocket.rawPayloadLabel=Body
websocket.rawPcpFieldsLabel=PCP fields (key:value, comma-separated; PCP mode only)
websocket.rawSendButton=Send raw
websocket.rawFeedPanel=Raw frame log
websocket.rawFeedEmpty=No frames yet.
websocket.divider=Layer 2 · Action router (built on the transport above)
websocket.sendPanel=Send action frame
websocket.actionLabel=Action
websocket.payloadLabel=Payload (JSON)
websocket.sendButton=Send action
websocket.pingButton=PING
websocket.orderUpdateButton=ORDER_UPDATE
websocket.disconnectServerButton=DISCONNECT (server closes 1001)
websocket.terminateServerButton=TERMINATE (server kills socket)
websocket.feedPanel=Action feed
websocket.feedEmpty=No frames yet. Connect and press PING to see the round-trip.
```

- [ ] **Step 8.2: Commit**

```bash
git add packages/demo-app/webapp/i18n/i18n.properties
git commit -m "feat(demo-app): i18n strings for layered WebSocket demo

Adds raw-transport panel labels, divider header, failing-endpoint and
Reconnect button labels. Updates the intro text to describe the
layered model."
```

---

### Task 9: Rewrite `WebSocketDemo.controller.ts`

**Files:**

- Modify: `packages/demo-app/webapp/controller/WebSocketDemo.controller.ts`

- [ ] **Step 9.1: Replace the file contents**

```ts
import JSONModel from "sap/ui/model/json/JSONModel";
import type WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import type WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";
import BaseController from "./BaseController";

interface ActionFeedEntry {
	at: string;
	direction: "send" | "recv";
	action: string;
	summary: string;
	mode: "pcp" | "plain";
	wire: string;
}

interface RawFeedEntry {
	at: string;
	direction: "send" | "recv";
	data: string;
	pcpFields: string;
}

const MAX_FEED_ENTRIES = 100;
const URL_NORMAL = "/ws/notifications";
const URL_FAILING = "/ws/notifications-broken";

/**
 * Controller for the WebSocket demo view. Exercises both layers of the
 * WebSocket API:
 *
 * - Layer 1 (transport): the component's `WebSocketService`, used directly
 *   for raw send + raw frame log.
 * - Layer 2 (router): the component's `WebSocketActionRouter`, used for
 *   action-routed send + action feed.
 *
 * Both share the single component-scoped service instance, so connection
 * state is shared too.
 *
 * @namespace demo.util.app.controller
 */
export default class WebSocketDemo extends BaseController {
	private wsService!: WebSocketService;
	private wsRouter!: WebSocketActionRouter;
	private currentUrl: string = URL_NORMAL;

	public onInit(): void {
		const model = new JSONModel({
			usePcp: false,
			connected: false,
			statusText: "Disconnected",
			statusState: "None",
			retryStatus: "idle",
			retryExhausted: false,
			// Layer-2 (router) panel
			sendAction: "PING",
			sendPayload: '{"t":1}',
			feed: [] as ActionFeedEntry[],
			// Layer-1 (raw transport) panel
			rawPayload: "hello",
			rawPcpFields: "action:HELLO",
			rawFeed: [] as RawFeedEntry[],
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");

		this.wsService = this.getOwnerComponent().getWebSocketService();
		this.wsRouter = this.getOwnerComponent().getWebSocketActionRouter();

		// Layer-2: action handlers register on the router. Each callback
		// pushes an entry into the action feed.
		this.wsRouter.registerAction("HELLO", (data) => this._recordAction("recv", "HELLO", data));
		this.wsRouter.registerAction("PONG", (data) => this._recordAction("recv", "PONG", data));
		this.wsRouter.registerAction("ORDER_UPDATE_ACK", (data) =>
			this._recordAction("recv", "ORDER_UPDATE_ACK", data),
		);

		// Layer-1: every inbound frame appears in the raw frame log.
		// Router dispatch and this listener fire independently on the same
		// frame; they are not mutually exclusive.
		this.wsService.attachMessage((event) => {
			const data = event.getParameter("data");
			const pcpFields = event.getParameter("pcpFields");
			this._recordRaw("recv", data, pcpFields);
		});
		this.wsService.attachOpen(() => {
			const usePcp = model.getProperty("/usePcp") as boolean;
			model.setProperty("/connected", true);
			model.setProperty("/statusText", `Connected (${usePcp ? "PCP" : "plain"})`);
			model.setProperty("/statusState", "Success");
			model.setProperty("/retryExhausted", false);
			this.logEvent(`open (usePCP=${usePcp})`);
		});
		this.wsService.attachClose((event) => {
			const code = event.getParameter("code");
			model.setProperty("/connected", false);
			model.setProperty("/statusText", `Disconnected (${code ?? "manual"})`);
			model.setProperty("/statusState", "Warning");
			this.logEvent(`close ${code ?? "(manual)"}`);
		});
		this.wsService.attachError(() => {
			this.logEvent("error event");
			model.setProperty("/statusState", "Error");
		});
		this.wsService.attachRetryScheduled((event) => {
			const attempt = event.getParameter("attempt");
			const delay = event.getParameter("delay");
			model.setProperty("/retryStatus", `attempt #${attempt} in ${Math.round(delay)} ms`);
			this.logEvent(`retryScheduled #${attempt} +${Math.round(delay)}ms`);
		});
		this.wsService.attachRetryReset(() => {
			model.setProperty("/retryStatus", "idle");
			model.setProperty("/retryExhausted", false);
		});
		this.wsService.attachRetryMaxAttemptsReached((event) => {
			const attempts = event.getParameter("attempts");
			model.setProperty("/retryStatus", `max attempts reached (${attempts})`);
			model.setProperty("/retryExhausted", true);
			this.logEvent(`retryMaxAttemptsReached after ${attempts}`);
		});
	}

	public onConnect(): void {
		this.currentUrl = URL_NORMAL;
		const model = this.getView()!.getModel("playground") as JSONModel;
		const usePcp = model.getProperty("/usePcp") as boolean;
		this.wsService.setupConnection(this.currentUrl, usePcp);
		this.logEvent(`setupConnection ${this.currentUrl} usePCP=${usePcp}`);
	}

	public onConnectFailing(): void {
		this.currentUrl = URL_FAILING;
		const model = this.getView()!.getModel("playground") as JSONModel;
		const usePcp = model.getProperty("/usePcp") as boolean;
		this.wsService.setupConnection(this.currentUrl, usePcp);
		this.logEvent(`setupConnection ${this.currentUrl} usePCP=${usePcp}`);
	}

	public onReconnect(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const usePcp = model.getProperty("/usePcp") as boolean;
		this.wsService.setupConnection(this.currentUrl, usePcp);
		this.logEvent(`reconnect ${this.currentUrl} usePCP=${usePcp}`);
	}

	public onDisconnect(): void {
		this.wsService.close();
		this.logEvent("close()");
	}

	// ---- Layer-2 (router) actions ----

	public onPing(): void {
		this._sendAction("PING", { t: Date.now() });
	}

	public onOrderUpdate(): void {
		this._sendAction("ORDER_UPDATE", { orderId: "1000001", status: "CONF" });
	}

	public onForceServerClose(): void {
		this._sendAction("DISCONNECT");
	}

	public onForceServerTerminate(): void {
		this._sendAction("TERMINATE");
	}

	public onSendCustom(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const action = (model.getProperty("/sendAction") as string) || "PING";
		const payloadRaw = (model.getProperty("/sendPayload") as string) ?? "";
		let data: unknown;
		if (payloadRaw.trim() === "") {
			data = undefined;
		} else {
			try {
				data = JSON.parse(payloadRaw);
			} catch {
				data = payloadRaw;
			}
		}
		this._sendAction(action, data);
	}

	// ---- Layer-1 (raw transport) action ----

	public onSendRaw(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const payload = (model.getProperty("/rawPayload") as string) ?? "";
		const pcpFieldsRaw = (model.getProperty("/rawPcpFields") as string) ?? "";
		const usePcp = model.getProperty("/usePcp") as boolean;
		const pcpFields = usePcp ? this._parsePcpFields(pcpFieldsRaw) : undefined;
		try {
			this.wsService.send(payload, pcpFields);
			this._recordRaw("send", payload, pcpFields);
		} catch (err) {
			this.logEvent(`raw send failed: ${(err as Error).message}`);
		}
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}

	private _sendAction(action: string, data?: unknown): void {
		try {
			this.wsRouter.sendAction(action, data);
		} catch (err) {
			this.logEvent(`send ${action} failed: ${(err as Error).message}`);
			return;
		}
		this._recordAction("send", action, data);
	}

	private _recordAction(direction: "send" | "recv", action: string, data: unknown): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		let summary: string;
		try {
			summary = data === undefined ? "" : JSON.stringify(data);
		} catch {
			summary = String(data);
		}
		const mode: "pcp" | "plain" = (model.getProperty("/usePcp") as boolean) ? "pcp" : "plain";
		const entry: ActionFeedEntry = {
			at: new Date().toLocaleTimeString(),
			direction,
			action,
			summary,
			mode,
			wire: this._buildWireRepresentation(mode, action, data),
		};
		const current = (model.getProperty("/feed") as ActionFeedEntry[]) || [];
		const next = [entry, ...current].slice(0, MAX_FEED_ENTRIES);
		model.setProperty("/feed", next);
	}

	private _recordRaw(
		direction: "send" | "recv",
		data: string,
		pcpFields: Record<string, string> | undefined,
	): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const fieldsStr =
			pcpFields === undefined || Object.keys(pcpFields).length === 0
				? "(none)"
				: Object.entries(pcpFields)
						.map(([k, v]) => `${k}:${v}`)
						.join(", ");
		const entry: RawFeedEntry = {
			at: new Date().toLocaleTimeString(),
			direction,
			data,
			pcpFields: fieldsStr,
		};
		const current = (model.getProperty("/rawFeed") as RawFeedEntry[]) || [];
		const next = [entry, ...current].slice(0, MAX_FEED_ENTRIES);
		model.setProperty("/rawFeed", next);
	}

	private _buildWireRepresentation(mode: "pcp" | "plain", action: string, data: unknown): string {
		let body: string;
		try {
			body = data === undefined ? "(empty)" : JSON.stringify(data);
		} catch {
			body = String(data);
		}
		if (mode === "pcp") {
			return `PCP headers [pcp-action:MESSAGE · pcp-body-type:text]  +  custom field [action:${action}]  +  body ${body}`;
		}
		let envelope: string;
		try {
			envelope = JSON.stringify({ action, data });
		} catch {
			envelope = `{ action: "${action}", data: <unserialisable> }`;
		}
		return `body ${envelope}`;
	}

	/**
	 * Formatter for the wire-format preview under the action-router Send
	 * panel. Shows the difference between PCP (action in custom header,
	 * payload in body) and plain (envelope in body) before the user clicks
	 * Send.
	 */
	public formatWirePreview(usePcp: boolean, action: string, payload: string): string {
		const rawAction = typeof action === "string" ? action : "";
		const rawPayload = typeof payload === "string" && payload.trim() ? payload : "";
		const emptyActionNote =
			rawAction.length === 0
				? " (empty action: dispatches only if a handler is registered for the empty string)"
				: "";
		if (usePcp) {
			const body = rawPayload.length === 0 ? "(empty)" : rawPayload;
			return `PCP wire: header action:${rawAction}, body ${body}${emptyActionNote}`;
		}
		let parsedData: unknown;
		try {
			parsedData = rawPayload.length === 0 ? undefined : JSON.parse(rawPayload);
		} catch {
			return `Plain wire: payload is not valid JSON: frame will not send`;
		}
		return `Plain wire: ${JSON.stringify({ action: rawAction, data: parsedData })}${emptyActionNote}`;
	}

	/**
	 * Parses a comma-separated `key:value, key:value` string into a record.
	 * Empty input or malformed entries return undefined.
	 */
	private _parsePcpFields(input: string): Record<string, string> | undefined {
		const trimmed = input.trim();
		if (trimmed === "") return undefined;
		const fields: Record<string, string> = {};
		for (const pair of trimmed.split(",")) {
			const idx = pair.indexOf(":");
			if (idx === -1) continue;
			const key = pair.slice(0, idx).trim();
			const value = pair.slice(idx + 1).trim();
			if (key === "") continue;
			fields[key] = value;
		}
		return Object.keys(fields).length > 0 ? fields : undefined;
	}
}
```

- [ ] **Step 9.2: Verify demo compiles**

Run: `npx tsc --noEmit -p packages/demo-app/tsconfig.json`
Expected: clean (the controller now uses the new APIs).

- [ ] **Step 9.3: Commit**

```bash
git add packages/demo-app/webapp/controller/WebSocketDemo.controller.ts
git commit -m "feat(demo-app): rewrite WebSocketDemo controller for layered API

- Pull WebSocketActionRouter from the component for action-routed
  send + dispatch.
- Use WebSocketService directly for raw send + raw frame log via the
  message event.
- Add onConnectFailing (connects to /ws/notifications-broken) and
  onReconnect (re-attempts the current URL after retry exhaustion).
- Track retryExhausted in the model so the view can enable the
  Reconnect button when the retry strategy has given up.
- Use the typed event wrappers (attachOpen, attachMessage, etc.)
  instead of the deleted getEventingFacade()."
```

---

### Task 10: Rewrite `WebSocketDemo.view.xml`

**Files:**

- Modify: `packages/demo-app/webapp/view/WebSocketDemo.view.xml`

- [ ] **Step 10.1: Replace the file contents**

```xml
<mvc:View controllerName="demo.util.app.controller.WebSocketDemo"
	xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m" xmlns:core="sap.ui.core">
	<Page id="websocketPage" title="{i18n>websocket.pageTitle}" showNavButton="true" navButtonPress=".onNavBack">
		<content>
			<VBox class="sapUiSmallMargin">
				<Title text="{i18n>websocket.header}" level="H3" class="sapUiSmallMarginBottom" />
				<Text text="{i18n>websocket.intro}" class="sapUiSmallMarginBottom" />

				<!-- Connection panel: shared between both layers. -->
				<Panel headerText="{i18n>websocket.connectionPanel}" class="sapUiSmallMarginBottom">
					<VBox class="sapUiSmallMargin">
						<HBox alignItems="Center" wrap="Wrap">
							<Label text="{i18n>websocket.statusLabel}" class="sapUiSmallMarginEnd" />
							<ObjectStatus
								text="{playground>/statusText}"
								state="{playground>/statusState}"
								class="sapUiSmallMarginEnd" />
							<CheckBox
								text="{i18n>websocket.usePcpLabel}"
								selected="{playground>/usePcp}"
								enabled="{= !${playground>/connected} }" />
						</HBox>
						<HBox class="sapUiSmallMarginTop" wrap="Wrap">
							<Button
								text="{i18n>websocket.connectButton}"
								press=".onConnect"
								type="Emphasized"
								enabled="{= !${playground>/connected} }"
								class="sapUiSmallMarginEnd sapUiTinyMarginBottom" />
							<Button
								text="{i18n>websocket.disconnectButton}"
								press=".onDisconnect"
								enabled="{playground>/connected}"
								class="sapUiSmallMarginEnd sapUiTinyMarginBottom" />
							<Button
								text="{i18n>websocket.connectFailingButton}"
								press=".onConnectFailing"
								type="Attention"
								enabled="{= !${playground>/connected} }"
								class="sapUiSmallMarginEnd sapUiTinyMarginBottom" />
							<Button
								text="{i18n>websocket.reconnectButton}"
								press=".onReconnect"
								enabled="{playground>/retryExhausted}"
								class="sapUiTinyMarginBottom" />
						</HBox>
						<HBox alignItems="Center" class="sapUiSmallMarginTop">
							<Label text="{i18n>websocket.retryStatus}:" class="sapUiTinyMarginEnd" />
							<BusyIndicator
								visible="{= ${playground>/retryStatus} !== 'idle' &amp;&amp; !${playground>/retryExhausted} }"
								size="1rem"
								class="sapUiTinyMarginEnd" />
							<ObjectStatus
								text="{playground>/retryStatus}"
								state="{= ${playground>/retryStatus} === 'idle' ? 'None' : (${playground>/retryExhausted} ? 'Error' : 'Warning') }" />
						</HBox>
					</VBox>
				</Panel>

				<!-- Layer 1: raw transport. Sits on top because it's the
				     foundational API; everything else (including the router
				     panel below) builds on this. -->
				<Panel headerText="{i18n>websocket.rawPanel}" class="sapUiSmallMarginBottom">
					<VBox class="sapUiSmallMargin">
						<Text text="{i18n>websocket.rawIntro}" class="sapUiTinyMarginBottom" />
						<HBox alignItems="End" wrap="Wrap">
							<VBox class="sapUiSmallMarginEnd sapUiTinyMarginBottom" width="320px">
								<Label text="{i18n>websocket.rawPayloadLabel}" />
								<Input value="{playground>/rawPayload}" />
							</VBox>
							<VBox class="sapUiSmallMarginEnd sapUiTinyMarginBottom" width="320px">
								<Label text="{i18n>websocket.rawPcpFieldsLabel}" />
								<Input value="{playground>/rawPcpFields}" />
							</VBox>
							<Button
								text="{i18n>websocket.rawSendButton}"
								press=".onSendRaw"
								type="Emphasized"
								enabled="{playground>/connected}"
								class="sapUiTinyMarginBottom" />
						</HBox>
						<Panel headerText="{i18n>websocket.rawFeedPanel}" expandable="true" expanded="true" class="sapUiSmallMarginTop">
							<ScrollContainer height="200px" vertical="true" horizontal="false">
								<List
									items="{playground>/rawFeed}"
									noDataText="{i18n>websocket.rawFeedEmpty}">
									<CustomListItem>
										<VBox class="sapUiTinyMargin">
											<HBox alignItems="Center" justifyContent="SpaceBetween">
												<Text text="{playground>at}" />
												<ObjectStatus
													text="{playground>direction}"
													state="{= ${playground>direction} === 'recv' ? 'Success' : 'Information' }" />
											</HBox>
											<Text text="data: {playground>data}" class="sapUiTinyMarginTop" />
											<Text text="pcpFields: {playground>pcpFields}" class="sapUiTinyMarginTop" />
										</VBox>
									</CustomListItem>
								</List>
							</ScrollContainer>
						</Panel>
					</VBox>
				</Panel>

				<!-- Divider. Visually separates the two layers and labels what
				     the panels below build on. -->
				<Title text="{i18n>websocket.divider}" level="H4" class="sapUiSmallMarginTop sapUiSmallMarginBottom" />

				<!-- Layer 2: action router. Opt-in convenience built on top of
				     the transport above. -->
				<Panel headerText="{i18n>websocket.sendPanel}" class="sapUiSmallMarginBottom">
					<VBox class="sapUiSmallMargin">
						<HBox alignItems="End" wrap="Wrap">
							<VBox class="sapUiSmallMarginEnd sapUiTinyMarginBottom" width="160px">
								<Label text="{i18n>websocket.actionLabel}" />
								<Input value="{playground>/sendAction}" />
							</VBox>
							<VBox class="sapUiSmallMarginEnd sapUiTinyMarginBottom" width="320px">
								<Label text="{i18n>websocket.payloadLabel}" />
								<Input value="{playground>/sendPayload}" />
							</VBox>
							<Button
								text="{i18n>websocket.sendButton}"
								press=".onSendCustom"
								type="Emphasized"
								enabled="{playground>/connected}"
								class="sapUiTinyMarginBottom" />
						</HBox>
						<Text
							class="sapUiTinyMarginTop"
							text="{
								parts: [
									'playground>/usePcp',
									'playground>/sendAction',
									'playground>/sendPayload'
								],
								formatter: '.formatWirePreview'
							}" />
						<HBox class="sapUiSmallMarginTop" wrap="Wrap">
							<Button text="{i18n>websocket.pingButton}" press=".onPing"
								enabled="{playground>/connected}" class="sapUiSmallMarginEnd sapUiTinyMarginBottom" />
							<Button text="{i18n>websocket.orderUpdateButton}" press=".onOrderUpdate"
								enabled="{playground>/connected}" class="sapUiSmallMarginEnd sapUiTinyMarginBottom" />
							<Button text="{i18n>websocket.disconnectServerButton}"
								press=".onForceServerClose" type="Attention"
								enabled="{playground>/connected}" class="sapUiSmallMarginEnd sapUiTinyMarginBottom" />
							<Button text="{i18n>websocket.terminateServerButton}"
								press=".onForceServerTerminate" type="Reject"
								enabled="{playground>/connected}" class="sapUiTinyMarginBottom" />
						</HBox>
					</VBox>
				</Panel>

				<Panel headerText="{i18n>websocket.feedPanel}" class="sapUiSmallMarginBottom">
					<ScrollContainer height="320px" vertical="true" horizontal="false">
						<List
							items="{playground>/feed}"
							noDataText="{i18n>websocket.feedEmpty}">
							<CustomListItem>
								<VBox class="sapUiTinyMargin">
									<HBox alignItems="Center" justifyContent="SpaceBetween">
										<Text text="{playground>at} – {playground>action}" />
										<ObjectStatus
											text="{= ${playground>direction} + ' · ' + ${playground>mode} }"
											state="{= ${playground>direction} === 'recv' ? 'Success' : 'Information' }" />
									</HBox>
									<Text text="data: {playground>summary}" class="sapUiTinyMarginTop" />
									<Text text="wire: {playground>wire}" class="sapUiTinyMarginTop" />
								</VBox>
							</CustomListItem>
						</List>
					</ScrollContainer>
				</Panel>

				<Panel headerText="Event Log" expandable="true" expanded="false">
					<VBox class="sapUiSmallMargin">
						<TextArea
							value="{playground>/eventLog}"
							rows="10"
							width="100%"
							editable="false"
							growing="false" />
					</VBox>
				</Panel>
			</VBox>
		</content>
	</Page>
</mvc:View>
```

- [ ] **Step 10.2: Smoke test the demo**

Run: `npm start` (in `packages/demo-app`). Navigate to `#/websocket`. Verify the layout: connection panel on top, raw transport panel below it, divider title, action router panel, action feed, event log. Click `Connect`, then `PING`, and confirm the action feed shows send + recv pairs and the raw frame log shows the corresponding raw frames.

Stop the dev server.

- [ ] **Step 10.3: Commit**

```bash
git add packages/demo-app/webapp/view/WebSocketDemo.view.xml
git commit -m "feat(demo-app): layered WebSocket demo view

Connection panel on top, then Layer 1 (raw transport) panel with
its own send + frame log, then a divider title, then Layer 2
(action router) panel with the existing send/quick-action UI and
its action feed. Reconnect button is enabled only when retry has
exhausted; failing-endpoint button connects to the broken mock
route to drive retry to exhaustion."
```

---

## Phase 5: Documentation

### Task 11: Update `packages/lib/README.md` § websocket

**Files:**

- Modify: `packages/lib/README.md` (the `### websocket` section starting around line 573)

- [ ] **Step 11.1: Locate the existing section**

Find the section that starts with `### websocket` in `packages/lib/README.md`. It currently spans the heading + a recipe block using `registerAction` / `sendAction` directly on `WebSocketService`.

- [ ] **Step 11.2: Replace the websocket section**

Replace the entire `### websocket` block (heading + body) with:

````markdown
### websocket

> API reference below. For consumer recipes (component-scoped lifecycle, PCP opt-in, raw transport vs action router, retry-strategy events, server-initiated disconnect scenarios, failing-endpoint simulator, and the sibling UI5 custom middleware that mocks the server end for local development) see [demo-app README § websocket](../demo-app/README.md#websocket).

Two-layer API: a transport-only `WebSocketService` and an opt-in `WebSocketActionRouter` that composes it.

```ts
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

// Layer 1: transport. Open, send, close, retry, lifecycle events. No
// routing opinion. Constructor accepts optional RetryStrategySettings.
const svc = new WebSocketService();
svc.attachOpen(() => console.log("connected"));
svc.attachMessage((event) => {
	const data = event.getParameter("data");
	const pcpFields = event.getParameter("pcpFields");
	// Every inbound frame, raw. No parsing, no filtering.
});
svc.setupConnection("/ws/notifications", true);
svc.send("payload", { action: "X" }); // raw send with optional PCP custom header

// Layer 2 (opt-in): action router built on top of the same service.
const router = new WebSocketActionRouter(svc);
router.registerAction("NOTIFICATION", (data) => showNotification(data));
router.registerAction("STATUS_UPDATE", (data) => updateStatus(data));
router.sendAction("ORDER_UPDATE", { orderId: "1000001" });

// Both observers fire on every PONG frame: the router invokes the
// registered handler, and any service.attachMessage listener also
// receives the raw frame. They are independent.
```

`WebSocketService` extends `EventProvider` and ships hand-written typed wrappers (`attachOpen`, `detachOpen`, `attachOpenOnce`, `fireOpen`, and the same set per event in `WebSocketServiceEventMap`). The inherited `attachEvent` / `detachEvent` / `attachEventOnce` remain available as untyped escape hatches.

`WebSocketActionRouter` extends `BaseObject` and accepts an options object:

| option          | default                            | purpose                                                               |
| --------------- | ---------------------------------- | --------------------------------------------------------------------- |
| `pcpHeaderName` | `"action"`                         | PCP custom header field carrying the routing key                      |
| `plainEncode`   | `(a, d) => JSON.stringify({a, d})` | Plain-mode body encoder                                               |
| `plainDecode`   | parses `{action, data}` JSON       | Plain-mode body decoder; returns `null` to fall through (no dispatch) |

Action names are matched verbatim. Empty string is legal (PCP v1.0 spec permits empty `field-value`). Re-registering the same name silently replaces. The router's `sendAction` catches `JSON.stringify` failures and logs them rather than propagating; same defensive pattern for any custom encoder that throws.

Lifecycle: destroy the router before destroying the service so the message listener detaches cleanly.
````

- [ ] **Step 11.3: Verify markdown link checker passes**

Run: `npm run check`
Expected: clean fmt + lint + typecheck + ui5lint + link check.

- [ ] **Step 11.4: Commit**

```bash
git add packages/lib/README.md
git commit -m "docs(lib): rewrite websocket section for layered API

Two-layer model with both class signatures, options table for the
router, and the verbatim-action-matching contract spelled out. The
recipe pointer to the demo-app README continues to cover the
component-scoped wiring and end-to-end scenarios."
```

---

### Task 12: Update `packages/demo-app/README.md` § websocket

**Files:**

- Modify: `packages/demo-app/README.md` (the `## websocket` section starting around line 262)

- [ ] **Step 12.1: Locate the existing section**

Find `## websocket` in `packages/demo-app/README.md`. It currently has one combined recipe ("register and instantiate `WebSocketService` at component scope") plus subsections on action registry usage, send semantics, server-initiated disconnects, and design-decisions notes.

- [ ] **Step 12.2: Replace the websocket section**

Replace the entire `## websocket` block with:

````markdown
## websocket

`WebSocketService` is the transport-only Layer 1 (open, send, close, retry, lifecycle events). `WebSocketActionRouter` is the opt-in Layer 2 facade that composes a service and adds action dispatch on top. The demo exercises both against a local mock server that lives inside the demo-app as a sibling UI5 custom middleware (`wsmock/`) and mounts WebSocket routes alongside `sap-fe-mockserver`. The middleware provides handler-discovery for WebSocket mocks: per-route handler modules with lifecycle hooks and an action dispatch map. PCP subprotocol negotiation is transparent to handlers.

> Demo view: [`webapp/view/WebSocketDemo.view.xml`](webapp/view/WebSocketDemo.view.xml). The view exposes both layers in a single page: raw-transport panel on top (foundational API), divider, action-router panel below (opt-in convenience). A failing-endpoint button drives the retry strategy to exhaustion in a few seconds; a Reconnect button restarts fresh after exhaustion.

### Recipe: register both layers at component scope (recommended pattern for typical apps)

```ts
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

export default class Component extends UIComponent {
	private webSocketService!: WebSocketService;
	private webSocketActionRouter!: WebSocketActionRouter;

	public init(): void {
		super.init();
		this.webSocketService = new WebSocketService();
		this.webSocketActionRouter = new WebSocketActionRouter(this.webSocketService);
	}

	public getWebSocketService(): WebSocketService {
		return this.webSocketService;
	}
	public getWebSocketActionRouter(): WebSocketActionRouter {
		return this.webSocketActionRouter;
	}

	public exit(): void {
		// Destroy the router before the service so its message listener
		// detaches cleanly.
		this.webSocketActionRouter.destroy();
		this.webSocketService.destroy();
	}
}
```

The library does not dictate this pattern. Alternative shapes that work just as well: instantiate the router per-controller (multiple routers on one connection, each with its own action set), or have a single router dispatch to controls via your own message bus. Pick what fits the app's structure.

### Recipe: action router (typical case)

```ts
const router = this.getOwnerComponent().getWebSocketActionRouter();
router.registerAction("HELLO", (data) => this._record("recv", "HELLO", data));
router.registerAction("PONG", (data) => this._record("recv", "PONG", data));
router.registerAction("ORDER_UPDATE_ACK", (data) => this._record("recv", "ORDER_UPDATE_ACK", data));

// Send. Picks PCP custom header + body in PCP mode, plainEncode in plain mode.
router.sendAction("PING", { t: Date.now() });
router.sendAction("ORDER_UPDATE", { orderId: "1000001", status: "CONF" });
```

`registerAction` stores one callback per action name in a Map (re-registering overwrites). `sendAction(action, data?)` writes the same call site whether the underlying socket is PCP or plain; the router translates per mode.

### Recipe: raw transport (no router)

```ts
const svc = this.getOwnerComponent().getWebSocketService();

svc.attachMessage((event) => {
	const data = event.getParameter("data");
	const pcpFields = event.getParameter("pcpFields");
	// Every inbound frame, raw. Use this when you need a custom dispatcher
	// or want to observe frames in parallel with the router.
	myCustomDispatcher(data, pcpFields);
});

// Raw send. pcpFields are dropped on plain WebSockets with a warning.
svc.send("hello", { action: "X" });
```

Both observers can coexist on the same connection: a router-handled `PONG` frame still fires `attachMessage` listeners with the raw body. The router does not interpose on the transport.

### Recipe: failing-endpoint simulator

The wsmock middleware exposes `/ws/notifications-broken`, a route whose handler `terminate()`s immediately on connect. With the demo's reduced retry settings (`{ initialDelay: 300, maxDelay: 1500, maxAttempts: 3, maxJitter: 200 }` passed to `new WebSocketService(...)`), connecting to that endpoint exhausts the retry strategy in ~3-5 seconds and surfaces `retryMaxAttemptsReached`. The Reconnect button in the demo view is enabled in the exhausted state and re-attempts the current URL fresh; `RetryStrategy` resets its counter internally before firing `maxAttemptsReached`, so the next reconnect starts from `attempt #1`.

```ts
// Demo Component instantiates the service with reduced settings so the
// simulator finishes in a few seconds. Real apps pass no arguments and
// get the production defaults (1s/16s/10/3s).
this.webSocketService = new WebSocketService({
	initialDelay: 300,
	maxDelay: 1500,
	maxAttempts: 3,
	maxJitter: 200,
});
```

### Server-initiated disconnect scenarios

The demo's `notifications` handler exposes two server-initiated disconnect actions so the `WebSocketService.RetryStrategy` can be observed end-to-end:

- **DISCONNECT** sends from the client; the server closes with code 1001. RetryStrategy schedules a reconnect.
- **TERMINATE** hard-kills the socket; the client observes 1006. RetryStrategy schedules a reconnect.

A manual `Disconnect` button on the client closes with code 1000 and bypasses retry.

### Notes

- **PCP frames route via custom header fields, plain frames via the configured codec.** This matches the PCP v1.0 spec's intent that applications carry routing metadata in header fields while the body holds the payload. The router's `sendAction` picks the right shape per mode; the middleware's decoder reads `pcpFields[headerName]` in PCP mode and runs `plainDecode` in plain mode. Handlers do not see the distinction.
- **Action names are matched verbatim.** Case, whitespace, and Unicode are all significant. If a peer emits `"ORDER_UPDATE"` and you registered `"order_update"`, the frame falls through to `attachMessage` listeners and is not dispatched. Normalization, if you need it, is your responsibility on both register and decode sides.
- **`registerAction` overwrites by name.** Registering `PING` twice replaces the first handler. `unregisterAction(name)` is the explicit removal path.
- **Destruction order matters.** `router.destroy()` before `service.destroy()`. The router's `destroy` detaches its `message` listener; if the service is destroyed first, the EventProvider tear-down runs while the listener is still attached.
````

- [ ] **Step 12.3: Verify the markdown link checker passes**

Run: `npm run check`
Expected: clean.

- [ ] **Step 12.4: Commit**

```bash
git add packages/demo-app/README.md
git commit -m "docs(demo-app): rewrite websocket section for layered API

- Recipe: register both layers at component scope
- Recipe: action router (typical case)
- Recipe: raw transport (no router)
- Recipe: failing-endpoint simulator
- Server-initiated disconnect scenarios kept; expanded notes section
  (verbatim action matching, destruction order)."
```

---

## Phase 6: Verification

### Task 13: Run the full check suite

**Files:** none (verification only)

- [ ] **Step 13.1: Run check**

Run: `npm run check`
Expected: oxfmt clean + oxlint clean + ui5lint clean (all workspaces) + tsc clean across both workspaces + markdown link check clean.

If anything fails: fix the issue, re-run, do not proceed until clean.

- [ ] **Step 13.2: Run full test suite**

Run: `npm test`
Expected: all QUnit tests pass (was 837 before; new total ≈ 837 minus deleted action-related service tests + new router tests + new typed-wrapper tests + new constructor tests, roughly 850-880 range; exact count depends on iteration).

If any test fails: read the failure, fix, re-run.

---

### Task 14: Manual demo verification

**Files:** none (verification only)

- [ ] **Step 14.1: Start the dev server**

Run: `npm start` (in `packages/demo-app`).

- [ ] **Step 14.2: Verify each demo scenario**

Open `http://localhost:8080` in the browser. Navigate to `#/websocket`.

For each row in the checklist, click through and verify the expected behaviour. Mark only after observing.

- [ ] PCP toggle off: Click `Connect`. Status shows `Connected (plain)`. Click `PING`. Action feed shows `send PING` then `recv PONG` with matching `t` payloads. Raw frame log shows the corresponding `{action:PONG,data:{t:...}}` envelope.
- [ ] PCP toggle on (after disconnect): Click `Connect`. Status shows `Connected (PCP)`. Click `PING`. Action feed shows `send PING · pcp` then `recv PONG · pcp`. Raw frame log shows raw body + `pcpFields: action:PONG`.
- [ ] Click `ORDER_UPDATE`. Action feed shows `send ORDER_UPDATE` then `recv ORDER_UPDATE_ACK`.
- [ ] Send custom action: type action `PING`, payload `null`. Click `Send action`. Receive PONG with `data: null` (PCP and plain mode both round-trip the scalar).
- [ ] Same with payload `42`, `true`, `"hello"`. All round-trip.
- [ ] Click `DISCONNECT (server closes 1001)`. Status flips to `Disconnected (1001)`, then a `retryScheduled #1` appears in the retry strip, the busy indicator spins, then the connection re-establishes.
- [ ] Click `TERMINATE (server kills socket)`. Same retry behaviour, close code `1006`.
- [ ] Click `Disconnect` (manual). Status flips to `Disconnected (manual)`. No retry.
- [ ] Click `Connect to failing endpoint`. Connection fails, retry strip shows `attempt #1 in ~300ms`, then `attempt #2`, then `attempt #3`, then `max attempts reached (3)` in red. Reconnect button enables.
- [ ] Click `Reconnect`. Either re-attempts the failing endpoint (and exhausts again) or, after switching the PCP toggle and Connecting normally first, re-establishes correctly. (Reconnect uses the last URL.)
- [ ] Raw transport panel: connect normally. Type a body in `Body`, leave `PCP fields` empty (or PCP off). Click `Send raw`. Frame appears in raw feed as `send`, server logs depend on the body content.
- [ ] Raw transport panel with PCP on: type body `hello`, fields `action:HELLO`. Click `Send raw`. Server's HELLO handler does not exist for this path (it's `onConnect`-only), so no echo expected; the raw feed shows `send` only.

- [ ] **Step 14.3: Stop the dev server**

Stop the running `npm start`.

- [ ] **Step 14.4: Mark verification complete in commit message of the next push (no separate commit)**

This is a checklist task; do not create a commit just for verification. The PR description should reference the manual verification list.

---

## Plan self-review

After writing the complete plan above, here are the spec-coverage and consistency checks:

**Spec coverage:**

- ✅ Layer 1 / Layer 2 split: Tasks 2, 5
- ✅ `message` event reshape: Tasks 2 (impl) + 3 (test)
- ✅ Typed `attachX`/`detachX` wrappers replacing facade: Task 2 (impl) + 3 (test) + Task 9 (consumer)
- ✅ Constructor `retrySettings`: Task 2 (impl) + 3 (test) + Task 6 (demo wiring)
- ✅ `WebSocketActionRouter` with options: Tasks 4 + 5
- ✅ `defaultPlainDecode` / `defaultPlainEncode` exports: Task 5
- ✅ Action name no-normalization: Task 5 (impl, JSDoc) + 4 (tests for empty action, replacement)
- ✅ Demo single view, layered layout: Task 10
- ✅ Demo failing-endpoint button + Reconnect: Task 9 + 10
- ✅ Demo retry config: Task 6
- ✅ Mock middleware addition: Task 7
- ✅ Lib README rewrite: Task 11
- ✅ Demo-app README rewrite: Task 12
- ✅ Hard cut, no shim: Task 2 deletes the moved APIs

**Type consistency:**

- `WebSocketActionRouter` constructor signature `(service: WebSocketService, options?: WebSocketActionRouterOptions)` matches across types.ts (Task 1), router impl (Task 5), router tests (Task 4), and Component wiring (Task 6).
- `WebSocketServiceEventMap.message` shape `{ data: string; pcpFields?: Record<string, string> }` matches across types.ts (Task 1), `_onMessage` (Task 2), service tests (Task 3), router internals (Task 5), and the controller's `attachMessage` call (Task 9).
- `pcpHeaderName` property name consistent across types.ts, router impl, router tests, README.

**No placeholders.** Every task has runnable commands, complete code, and concrete commit messages.

---

**Plan complete and saved to `docs/superpowers/plans/2026-04-22-websocket-layered-redesign.md`.**

Two execution options:

1. **Subagent-Driven (recommended).** I dispatch a fresh subagent per task, review between tasks, fast iteration.
2. **Inline Execution.** Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
