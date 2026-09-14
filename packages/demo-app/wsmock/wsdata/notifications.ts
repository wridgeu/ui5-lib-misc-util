import type { PcpFrame, WebSocketContext, WebSocketHandler } from "ui5-middleware-ws-mock";
import { encode } from "ui5-middleware-ws-mock";

/**
 * Demo WebSocket handler wired at `/ws/notifications`.
 *
 * The middleware is transport-only since 0.2.0, so this file rebuilds the
 * named-action dispatch on top of `onMessage` using the same wire contract
 * the client-side `WebSocketActionRouter` (in `packages/lib/src/websocket`)
 * speaks:
 *
 *   - PCP mode: routing key in the `action` PCP custom header field; payload
 *     in the body, JSON-encoded.
 *   - Plain mode: `{ action, data }` JSON envelope in the body.
 *
 * Action set (mirrors the `WebSocketDemo` view):
 *   - HELLO: pushed on connect with the negotiated subprotocol mode
 *   - PING: round-trips the payload back as PONG (liveness)
 *   - DISCONNECT: closes with 1001 so the client's RetryStrategy reconnects
 *   - TERMINATE: hard-kills the socket (client observes 1006)
 *   - ORDER_UPDATE: echoes the payload as ORDER_UPDATE_ACK
 */

const ACTION_HEADER = "action";

type Action = (ctx: WebSocketContext, data: unknown) => void;

const actions: Record<string, Action> = {
	PING: (ctx, data) => sendAction(ctx, "PONG", data),
	DISCONNECT: (ctx) => {
		ctx.log.info("DISCONNECT requested; closing with 1001");
		ctx.close(1001, "requested");
	},
	TERMINATE: (ctx) => {
		ctx.log.info("TERMINATE requested; killing socket");
		ctx.terminate();
	},
	ORDER_UPDATE: (ctx, data) => sendAction(ctx, "ORDER_UPDATE_ACK", data),
};

const handler: WebSocketHandler = {
	onConnect: (ctx) => {
		const remote = ctx.req.socket.remoteAddress ?? "unknown";
		ctx.log.info(`connect from ${remote}`);
		sendAction(ctx, "HELLO", {
			greeting: "hi",
			mode: ctx.mode,
			at: new Date().toISOString(),
		});
	},

	onMessage: (ctx, message) => {
		const decoded = decodeAction(message);
		if (decoded === null) {
			ctx.log.verbose(`unhandled frame (no action key) raw=${stringify(message)}`);
			return;
		}
		const fn = Object.hasOwn(actions, decoded.action) ? actions[decoded.action] : undefined;
		if (!fn) {
			ctx.log.verbose(`unhandled action=${decoded.action}`);
			return;
		}
		fn(ctx, decoded.data);
	},

	onClose: (ctx, code, reason) => {
		ctx.log.info(`disconnect ${code}${reason ? ` ${reason}` : ""}`);
	},
};

export default handler;

/**
 * Decode the inbound message into an `{ action, data }` pair using the wire
 * contract `WebSocketActionRouter` speaks. Returns `null` when the frame does
 * not carry an action key, so the caller can log it as unhandled.
 */
function decodeAction(message: string | PcpFrame): { action: string; data: unknown } | null {
	if (typeof message === "string") {
		// Plain mode: `{ action, data }` JSON envelope.
		try {
			const env = JSON.parse(message) as { action?: unknown; data?: unknown };
			if (typeof env.action !== "string") return null;
			return { action: env.action, data: env.data };
		} catch {
			return null;
		}
	}
	// PCP mode: routing key in the custom `action` header field; body is the
	// payload, best-effort JSON-decoded for compatibility with the client's
	// `tryParseJsonBody`.
	const action = message.fields[ACTION_HEADER];
	if (typeof action !== "string") return null;
	const data = message.body === "" ? undefined : tryParseJson(message.body);
	return { action, data };
}

/**
 * Send an action-routed reply. Mirrors `WebSocketActionRouter.sendAction`:
 *
 *   - PCP: payload JSON-serialized into the body, action emitted as the
 *     `action` PCP custom header field. `data === undefined` → empty body.
 *   - Plain: `{ action, data }` JSON envelope as the body.
 */
function sendAction(ctx: WebSocketContext, action: string, data: unknown): void {
	if (ctx.mode === "pcp") {
		const body = data === undefined ? "" : JSON.stringify(data);
		ctx.ws.send(encode({ fields: { [ACTION_HEADER]: action }, body }));
		return;
	}
	ctx.send(JSON.stringify({ action, data }));
}

function tryParseJson(raw: string): unknown {
	try {
		return JSON.parse(raw);
	} catch {
		return raw;
	}
}

function stringify(message: string | PcpFrame): string {
	return typeof message === "string" ? message : message.body;
}
