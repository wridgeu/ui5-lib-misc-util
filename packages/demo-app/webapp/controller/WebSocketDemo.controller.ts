import { InvisibleMessageMode } from "sap/ui/core/library";
import JSONModel from "sap/ui/model/json/JSONModel";
import type WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import type {
	WebSocketService$CloseEvent,
	WebSocketService$MessageEvent,
	WebSocketService$RetryMaxAttemptsReachedEvent,
	WebSocketService$RetryScheduledEvent,
} from "ui5/misc/util/websocket/WebSocketService";
import type WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";
import { z } from "zod";
import BaseController from "./BaseController";

/** The mock server's greeting frame (see wsmock/wsdata/notifications.ts). */
const Hello = z.object({ greeting: z.string(), mode: z.string(), at: z.string() });

interface ActionFeedEntry {
	at: string;
	direction: "send" | "recv";
	action: string;
	summary: string;
	mode: "pcp" | "plain";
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

const INITIAL_STATE = {
	usePcp: false,
	connected: false,
	statusText: "Disconnected",
	statusState: "None",
	retryStatus: "idle",
	retryExhausted: false,
	/** idle | stopped | scheduled | exhausted; the view binds this, not the display text. */
	retryState: "idle",
	lastEvent: "—",
	svcState: "isConnected: false, isPCP: false",
	forcePcpFields: false,
	/** A retry is scheduled and not yet exhausted. */
	retrying: false,
	sendAction: "PING",
	sendPayload: '{"t":1}',
	feed: [] as ActionFeedEntry[],
	rawPayload: "hello",
	rawPcpFields: "action:HELLO",
	rawFeed: [] as RawFeedEntry[],
	eventLog: "",
};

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

	// Bound service-event handlers. Stored once so the same reference can be
	// passed to attach* in onInit and detach* in onExit.
	private _onMessage = this._handleMessage.bind(this);
	private _onOpen = this._handleOpen.bind(this);
	private _onClose = this._handleClose.bind(this);
	private _onError = this._handleError.bind(this);
	private _onRetryScheduled = this._handleRetryScheduled.bind(this);
	private _onRetryReset = this._handleRetryReset.bind(this);
	private _onRetryMaxAttemptsReached = this._handleRetryMaxAttemptsReached.bind(this);

	// #region doc:ws-router-register
	// Bound action handlers for the router.
	private _onHello = (hello: z.infer<typeof Hello>): void =>
		this._recordAction("recv", "HELLO", hello);
	private _onPong = (data: unknown): void => this._recordAction("recv", "PONG", data);
	private _onOrderUpdateAck = (data: unknown): void =>
		this._recordAction("recv", "ORDER_UPDATE_ACK", data);

	public onInit(): void {
		const model = new JSONModel({ ...INITIAL_STATE });
		this.getView()!.setModel(model, "playground");

		this.wsService = this.getOwnerComponent().getWebSocketService();
		this.wsRouter = this.getOwnerComponent().getWebSocketActionRouter();

		// Layer-2: action handlers register on the router. Each callback
		// pushes an entry into the action feed.
		this.wsRouter.registerAction("HELLO", Hello, this._onHello);
		this.wsRouter.registerAction("PONG", this._onPong);
		this.wsRouter.registerAction("ORDER_UPDATE_ACK", this._onOrderUpdateAck);
		// #endregion doc:ws-router-register

		// Layer-1: every inbound frame appears in the raw frame log.
		// Router dispatch and this listener fire independently on the same
		// frame; they are not mutually exclusive.
		this.wsService.attachMessage(this._onMessage);
		this.wsService.attachOpen(this._onOpen);
		this.wsService.attachClose(this._onClose);
		this.wsService.attachError(this._onError);
		this.wsService.attachRetryScheduled(this._onRetryScheduled);
		this.wsService.attachRetryReset(this._onRetryReset);
		this.wsService.attachRetryMaxAttemptsReached(this._onRetryMaxAttemptsReached);
	}

	public onExit(): void {
		// The service and router are component-owned; only undo this
		// controller's subscriptions, in reverse attach order.
		this.wsService.detachRetryMaxAttemptsReached(this._onRetryMaxAttemptsReached);
		this.wsService.detachRetryReset(this._onRetryReset);
		this.wsService.detachRetryScheduled(this._onRetryScheduled);
		this.wsService.detachError(this._onError);
		this.wsService.detachClose(this._onClose);
		this.wsService.detachOpen(this._onOpen);
		this.wsService.detachMessage(this._onMessage);

		this.wsRouter.unregisterAction("ORDER_UPDATE_ACK", this._onOrderUpdateAck);
		this.wsRouter.unregisterAction("PONG", this._onPong);
		this.wsRouter.unregisterAction("HELLO", this._onHello);
	}

	// #region doc:ws-raw-message
	private _handleMessage(event: WebSocketService$MessageEvent): void {
		const data = event.getParameter("data");
		const pcpFields = event.getParameter("pcpFields");
		this._recordRaw("recv", data, pcpFields);
	}
	// #endregion doc:ws-raw-message

	private _handleOpen(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		// Ground truth for the connection mode is the service; the model's
		// /usePcp is the toggle for the *next* setupConnection and may drift
		// from reality if the user toggles during a retry, so resync it here.
		const usePcp = this.wsService.isPCP();
		model.setProperty("/usePcp", usePcp);
		model.setProperty("/connected", true);
		model.setProperty("/statusText", `Connected (${usePcp ? "PCP" : "plain"})`);
		model.setProperty("/statusState", "Success");
		model.setProperty("/retryExhausted", false);
		model.setProperty("/retrying", false);
		// Clear retry text proactively; retryReset also sets "idle" after
		// stabilityThreshold, but that is up to 1s after open.
		model.setProperty("/retryStatus", "idle");
		model.setProperty("/retryState", "idle");
		const text = `Connected (${usePcp ? "PCP" : "plain"})`;
		model.setProperty("/lastEvent", text);
		this._refreshSvcState();
		this.announce(text, InvisibleMessageMode.Polite);
		this.logEvent(`open (usePCP=${usePcp})`);
	}

	private _handleClose(event: WebSocketService$CloseEvent): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const code = event.getParameter("code");
		model.setProperty("/connected", false);
		model.setProperty("/statusText", `Disconnected (${code ?? "manual"})`);
		// A manual close (no code) is user intent: neutral, not Warning.
		model.setProperty("/statusState", code === undefined ? "None" : "Warning");
		// retryScheduled follows an abnormal close and overwrites this; if it
		// never does, the retry row must not claim "idle".
		if (code !== undefined && model.getProperty("/retryState") !== "exhausted") {
			model.setProperty("/retryState", "stopped");
		}
		const text = `Disconnected (${code ?? "manual"})`;
		model.setProperty("/lastEvent", text);
		this._refreshSvcState();
		this.announce(text, InvisibleMessageMode.Polite);
		this.logEvent(`close ${code ?? "(manual)"}`);
	}

	private _handleError(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		this.logEvent("error event");
		model.setProperty("/statusState", "Error");
		model.setProperty("/lastEvent", "Error event");
	}

	private _handleRetryScheduled(event: WebSocketService$RetryScheduledEvent): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const attempt = event.getParameter("attempt");
		const delay = event.getParameter("delay");
		model.setProperty("/retryStatus", `attempt #${attempt} in ${Math.round(delay)} ms`);
		model.setProperty("/retrying", true);
		model.setProperty("/retryState", "scheduled");
		model.setProperty("/lastEvent", `Retry #${attempt} scheduled in ${Math.round(delay)} ms`);
		this.logEvent(`retryScheduled #${attempt} +${Math.round(delay)}ms`);
	}

	private _handleRetryReset(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		model.setProperty("/retryStatus", "idle");
		model.setProperty("/retryExhausted", false);
		model.setProperty("/retrying", false);
		model.setProperty("/retryState", "idle");
	}

	private _handleRetryMaxAttemptsReached(
		event: WebSocketService$RetryMaxAttemptsReachedEvent,
	): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const attempts = event.getParameter("attempts");
		model.setProperty("/retryStatus", `max attempts reached (${attempts})`);
		model.setProperty("/retryExhausted", true);
		model.setProperty("/retrying", false);
		model.setProperty("/retryState", "exhausted");
		const text = `Retry gave up after ${attempts} attempts`;
		model.setProperty("/lastEvent", text);
		this.announce(text, InvisibleMessageMode.Assertive);
		this.logEvent(`retryMaxAttemptsReached after ${attempts}`);
	}

	public onConnect(): void {
		this._connect(URL_NORMAL);
	}

	public onConnectFailing(): void {
		this._connect(URL_FAILING);
	}

	/** reconnect() reopens the last URL and mode with a fresh retry budget. */
	public onReconnect(): void {
		this.logEvent("reconnect()");
		this._resetRetryRow();
		this.wsService.reconnect();
	}

	/**
	 * setupConnection() resets an exhausted retry budget itself. Only a socket
	 * that is still bound (open or opening) must be closed to switch endpoints.
	 */
	private _connect(url: string): void {
		this.currentUrl = url;
		const model = this.getView()!.getModel("playground") as JSONModel;
		const usePcp = model.getProperty("/usePcp") as boolean;
		this.logEvent(`setupConnection ${url} usePCP=${usePcp}`);
		if (this.wsService.isConnected() || this.wsService.isConnecting()) this.wsService.close();
		this._resetRetryRow();
		this.wsService.setupConnection(url, usePcp);
	}

	private _resetRetryRow(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		model.setProperty("/retryExhausted", false);
		model.setProperty("/retrying", false);
		model.setProperty("/retryState", "idle");
		model.setProperty("/retryStatus", "idle");
	}

	/** Advanced: setupConnection while a socket is bound; the library warns and keeps the socket. */
	public onConnectAgain(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const usePcp = model.getProperty("/usePcp") as boolean;
		this.wsService.setupConnection(this.currentUrl, usePcp);
		this.logEvent("setupConnection while connected: the library warned and kept the socket");
	}

	public onClearRawFeed(): void {
		(this.getView()!.getModel("playground") as JSONModel).setProperty("/rawFeed", []);
	}

	public onClearFeed(): void {
		(this.getView()!.getModel("playground") as JSONModel).setProperty("/feed", []);
	}

	public onClearEventLog(): void {
		(this.getView()!.getModel("playground") as JSONModel).setProperty("/eventLog", "");
	}

	private _refreshSvcState(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		model.setProperty(
			"/svcState",
			`isConnected: ${this.wsService.isConnected()}, isPCP: ${this.wsService.isPCP()}`,
		);
	}

	public onDisconnect(): void {
		this.logEvent("close()");
		this.wsService.close();
	}

	// ---- Layer-2 (router) actions ----

	// #region doc:ws-router-send
	public onPing(): void {
		this._sendAction("PING", { t: Date.now() });
	}

	public onOrderUpdate(): void {
		this._sendAction("ORDER_UPDATE", { orderId: "1000001", status: "CONF" });
	}
	// #endregion doc:ws-router-send

	public onForceServerClose(): void {
		this._sendAction("DISCONNECT");
	}

	public onForceServerTerminate(): void {
		this._sendAction("TERMINATE");
	}

	public onSendCustom(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const action = (model.getProperty("/sendAction") as string | undefined) ?? "";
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

	// #region doc:ws-raw-send
	public onSendRaw(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const payload = (model.getProperty("/rawPayload") as string) ?? "";
		const pcpFieldsRaw = (model.getProperty("/rawPcpFields") as string) ?? "";
		const usePcp = model.getProperty("/usePcp") as boolean;
		const force = model.getProperty("/forcePcpFields") as boolean;
		const pcpFields = usePcp || force ? this._parsePcpFields(pcpFieldsRaw) : undefined;
		try {
			this.wsService.send(payload, pcpFields);
			this._recordRaw("send", payload, pcpFields);
			if (force && !usePcp && pcpFields) {
				this.logEvent(
					"raw send with PCP fields on a plain socket: the library warned and dropped them",
				);
			}
		} catch (err) {
			this.logEvent(`raw send failed: ${(err as Error).message}`);
		}
	}
	// #endregion doc:ws-raw-send

	private _sendAction(action: string, data?: unknown): void {
		this.wsRouter.sendAction(action, data);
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

	/**
	 * Formatter for the per-entry wire-format row in the action feed. Re-derives
	 * the on-the-wire display string from the entry's `mode`, `action`, and
	 * already-stringified `summary`, so the model does not have to carry a
	 * pre-computed `wire` field.
	 */
	public formatActionWire(
		mode: "pcp" | "plain" | undefined,
		action: string | undefined,
		summary: string | undefined,
	): string {
		const body = summary || "(empty)";
		if (mode === "pcp") {
			return `wire: PCP headers [pcp-action:MESSAGE · pcp-body-type:text]  +  custom field [action:${action ?? ""}]  +  body ${body}`;
		}
		let envelope: string;
		try {
			const parsedData: unknown = summary ? JSON.parse(summary) : undefined;
			envelope = JSON.stringify({ action: action ?? "", data: parsedData });
		} catch {
			envelope = `{ "action": ${JSON.stringify(action ?? "")}, "data": ${JSON.stringify(summary)} }`;
		}
		return `wire: body ${envelope}`;
	}

	/**
	 * Formatter for the wire-format preview under the action-router Send
	 * panel. Shows the difference between PCP (action in custom header,
	 * payload in body) and plain (envelope in body) before the user clicks
	 * Send. Mirrors the parse-then-fallback semantics of `onSendCustom`, so
	 * a non-JSON payload previews as a JSON string literal rather than an
	 * error: the frame still sends with the raw text as `data`.
	 */
	public formatWirePreview(usePcp: boolean, action: string, payload: string): string {
		const rawAction = typeof action === "string" ? action : "";
		const rawPayload = typeof payload === "string" && payload.trim() ? payload : "";
		const emptyActionNote =
			rawAction.length === 0
				? " (empty action: dispatches only if a handler is registered for the empty string)"
				: "";
		let parsedData: unknown;
		if (rawPayload.length === 0) {
			parsedData = undefined;
		} else {
			try {
				parsedData = JSON.parse(rawPayload);
			} catch {
				parsedData = rawPayload;
			}
		}
		if (usePcp) {
			const body = parsedData === undefined ? "(empty)" : JSON.stringify(parsedData);
			return `PCP wire: header action:${rawAction}, body ${body}${emptyActionNote}`;
		}
		return `Plain wire: ${JSON.stringify({ action: rawAction, data: parsedData })}${emptyActionNote}`;
	}

	/**
	 * Parses a comma-separated `key:value, key:value` string into a record.
	 * Malformed entries are skipped; returns undefined when none remain.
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
