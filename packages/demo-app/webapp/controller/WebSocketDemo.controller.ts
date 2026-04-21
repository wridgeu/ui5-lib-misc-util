import JSONModel from "sap/ui/model/json/JSONModel";
import type WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import BaseController from "./BaseController";

interface FeedEntry {
	at: string;
	direction: "send" | "recv";
	action: string;
	summary: string;
}

const MAX_FEED_ENTRIES = 100;

/**
 * Controller for the WebSocket demo view. Wires the component-owned
 * `WebSocketService` to the view's playground model: connect / disconnect,
 * PCP vs plain subprotocol, send / receive action frames, and the retry
 * strategy status strip.
 *
 * Action handlers registered on the service fire when the library's default
 * parser extracts a matching `action` from the incoming frame; everything
 * else falls through to the `message` event and is logged as an
 * "(unmatched)" entry in the feed.
 *
 * @namespace demo.util.app.controller
 */
export default class WebSocketDemo extends BaseController {
	private wsService!: WebSocketService;

	public onInit(): void {
		const model = new JSONModel({
			usePcp: false,
			connected: false,
			statusText: "Disconnected",
			statusState: "None",
			retryStatus: "idle",
			sendAction: "PING",
			sendPayload: '{"t":1}',
			feed: [] as FeedEntry[],
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");

		this.wsService = this.getOwnerComponent().getWebSocketService();

		// Library's default parser extracts `action` from the received frame
		// and dispatches to the matching registered handler. Unmatched frames
		// fall through to the `message` event below.
		this.wsService.registerAction("HELLO", (data) => this._record("recv", "HELLO", data));
		this.wsService.registerAction("PONG", (data) => this._record("recv", "PONG", data));
		this.wsService.registerAction("ORDER_UPDATE_ACK", (data) =>
			this._record("recv", "ORDER_UPDATE_ACK", data),
		);

		const facade = this.wsService.getEventingFacade();
		facade.on("message", (event) => {
			this._record("recv", "(unmatched)", event.getParameter("data"));
		});
		facade.on("open", () => {
			const usePcp = model.getProperty("/usePcp") as boolean;
			model.setProperty("/connected", true);
			model.setProperty("/statusText", `Connected (${usePcp ? "PCP" : "plain"})`);
			model.setProperty("/statusState", "Success");
			this.logEvent(`open (usePCP=${usePcp})`);
		});
		facade.on("close", (event) => {
			const code = event.getParameter("code");
			model.setProperty("/connected", false);
			model.setProperty("/statusText", `Disconnected (${code ?? "manual"})`);
			model.setProperty("/statusState", "Warning");
			this.logEvent(`close ${code ?? "(manual)"}`);
		});
		facade.on("error", () => {
			this.logEvent("error event");
			model.setProperty("/statusState", "Error");
		});
		facade.on("retryScheduled", (event) => {
			const attempt = event.getParameter("attempt");
			const delay = event.getParameter("delay");
			model.setProperty("/retryStatus", `attempt #${attempt} in ${delay} ms`);
			this.logEvent(`retryScheduled #${attempt} +${delay}ms`);
		});
		facade.on("retryReset", () => {
			model.setProperty("/retryStatus", "idle");
		});
		facade.on("retryMaxAttemptsReached", (event) => {
			const attempts = event.getParameter("attempts");
			model.setProperty("/retryStatus", `max attempts reached (${attempts})`);
			this.logEvent(`retryMaxAttemptsReached after ${attempts}`);
		});
	}

	public onConnect(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const usePcp = model.getProperty("/usePcp") as boolean;
		this.wsService.setupConnection("/ws/notifications", usePcp);
		this.logEvent(`setupConnection /ws/notifications usePCP=${usePcp}`);
	}

	public onDisconnect(): void {
		this.wsService.close();
		this.logEvent("close()");
	}

	public onPing(): void {
		this._send("PING", { t: Date.now() });
	}

	public onOrderUpdate(): void {
		this._send("ORDER_UPDATE", { orderId: "1000001", status: "CONF" });
	}

	public onForceServerClose(): void {
		// Sends DISCONNECT; the server handler closes with code 1001 so the
		// client's RetryStrategy schedules a reconnect.
		this._send("DISCONNECT");
	}

	public onForceServerTerminate(): void {
		// Sends TERMINATE; the server hard-kills the socket without a close
		// handshake, so the client observes code 1006.
		this._send("TERMINATE");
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
				// Let non-JSON payload pass through as a string; useful for quick
				// scripted probes that do not need an object payload.
				data = payloadRaw;
			}
		}
		this._send(action, data);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}

	/**
	 * Sends an action frame to the server. The envelope `{pcpFields:{action},
	 * data}` matches what the library's default parser expects and is
	 * understood by the middleware in both plain and PCP modes: in PCP mode
	 * SapPcpWebSocket wraps the stringified envelope in a minimal PCP frame
	 * on the wire, and the middleware's decoder looks at the JSON body to
	 * recover the `action` when the PCP header doesn't carry one.
	 */
	private _send(action: string, data?: unknown): void {
		try {
			this.wsService.send(JSON.stringify({ pcpFields: { action }, data }));
		} catch (err) {
			this.logEvent(`send ${action} failed: ${(err as Error).message}`);
			return;
		}
		this._record("send", action, data);
	}

	/**
	 * Pushes an entry to the live feed. Keeps the list bounded so long
	 * sessions don't blow the view's render budget.
	 */
	private _record(direction: "send" | "recv", action: string, data: unknown): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		let summary: string;
		try {
			summary = data === undefined ? "" : JSON.stringify(data);
		} catch {
			summary = String(data);
		}
		const entry: FeedEntry = {
			at: new Date().toLocaleTimeString(),
			direction,
			action,
			summary,
		};
		const current = (model.getProperty("/feed") as FeedEntry[]) || [];
		const next = [entry, ...current].slice(0, MAX_FEED_ENTRIES);
		model.setProperty("/feed", next);
	}
}
