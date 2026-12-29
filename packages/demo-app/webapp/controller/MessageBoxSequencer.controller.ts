import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { Input$LiveChangeEvent } from "sap/m/Input";
import MessageBox from "sap/m/MessageBox";
import LibMessageBoxSequencer, {
	type MessageBoxSequencerOptions,
} from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";
import BaseController from "./BaseController";

// Same limits as the StepInput in the view, which keeps an out-of-range typed value.
const MIN_COUNT = 1;
const MAX_COUNT = 10;
const DELAY_MS = 2000;

/**
 * @namespace demo.util.app.controller
 */
export default class MessageBoxSequencer extends BaseController {
	private readonly _timers = new Set<ReturnType<typeof setTimeout>>();
	private _destroyDemo?: { seq: LibMessageBoxSequencer; timer: ReturnType<typeof setTimeout> };
	private _bundle?: ResourceBundle;
	/** Set while clear()/destroy() settle the dropped entries, which were never shown. */
	private _dropping = false;
	private _lifecycle: "visible" | "hidden" | "exited" = "visible";

	public onInit(): void {
		const model = new JSONModel({
			messageCount: 3,
			messageTemplate: "Message #index",
			canQueue: true,
			boxIcon: "NONE",
			boxTitle: "",
			queueDepth: 0,
			eventLog: "",
		});
		const view = this.getView()!;
		view.setModel(model, "playground");
		view.addEventDelegate({
			onBeforeHide: () => {
				this._lifecycle = "hidden";
				this.cancelPending();
			},
			onBeforeShow: () => {
				if (this._lifecycle !== "hidden") return;
				this._lifecycle = "visible";
				this.refreshQueueDepth();
			},
		});
		void this.getResourceBundle().then((bundle) => {
			if (this._lifecycle !== "exited") this._bundle = bundle;
		});
	}

	public onExit(): void {
		this._lifecycle = "exited";
		this.cancelPending();
		this.findPlaygroundModel()?.destroy();
	}

	private cancelPending(): void {
		for (const timer of this._timers) clearTimeout(timer);
		this._timers.clear();
		this.cancelDestroyDemo();
	}

	public onTemplateChange(event: Input$LiveChangeEvent): void {
		const value = event.getParameter("value") ?? "";
		this.playground().setProperty("/canQueue", value.trim() !== "");
	}

	private later(callback: () => void, delay: number): void {
		const timer = setTimeout(() => {
			this._timers.delete(timer);
			callback();
		}, delay);
		this._timers.add(timer);
	}

	/** The template with its blank check, or undefined when nothing may be queued. */
	private getTemplate(): string | undefined {
		const template = this.playground().getProperty("/messageTemplate") as string | undefined;
		return template?.trim() ? template : undefined;
	}

	private getCount(): number {
		const raw = Math.trunc(Number(this.playground().getProperty("/messageCount")));
		return Math.min(MAX_COUNT, Math.max(MIN_COUNT, raw || MIN_COUNT));
	}

	private refreshQueueDepth(): void {
		const seq = this.getOwnerComponent().getMessageBoxSequencer();
		this.playground().setProperty("/queueDepth", seq.getQueueDepth());
	}

	// MessageBox runs onClose before the sequencer's afterClose listener
	// dequeues the next message, so the depth is re-read on the next tick.
	// #region doc:sequencer-options
	private buildOptions(): MessageBoxSequencerOptions {
		const model = this.playground();
		const icon = (model.getProperty("/boxIcon") as string | undefined) || "NONE";
		const title = ((model.getProperty("/boxTitle") as string | undefined) ?? "").trim();
		return {
			...(icon !== "NONE" ? { icon: icon as MessageBoxSequencerOptions["icon"] } : {}),
			// A blank title falls back to the type ("Warning"), so the header is never empty.
			title: title || this.text(`sequencerTitle.${icon}`),
			// A question needs a choice; MessageBox.show defaults to OK only.
			...(icon === "QUESTION"
				? {
						actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
						emphasizedAction: MessageBox.Action.OK,
					}
				: {}),
			onClose: (action) => {
				if (this._dropping || this._lifecycle !== "visible") return;
				this.later(() => {
					this.refreshQueueDepth();
					const depth = this.playground().getProperty("/queueDepth") as number;
					this.logEvent(`Closed (action ${String(action)}), depth now ${depth}`);
				}, 0);
			},
		};
	}
	// #endregion doc:sequencer-options

	/** Falls back to the key until the bundle has loaded. */
	private text(key: string): string {
		return this._bundle?.getText(key) ?? key;
	}

	// #region doc:sequencer-batch
	private queueBatch(seq: LibMessageBoxSequencer, count: number, template: string): void {
		for (let i = 1; i <= count; i++) {
			seq.handleMessage(template.replaceAll("#index", String(i)), this.buildOptions());
		}
	}
	// #endregion doc:sequencer-batch

	public onQueueBatch(): void {
		const template = this.getTemplate();
		if (template === undefined) return;
		const count = this.getCount();
		this.queueBatch(this.getOwnerComponent().getMessageBoxSequencer(), count, template);
		this.refreshQueueDepth();
		this.logEvent(`Queued ${count} messages using template "${template}"`);
	}

	public onQueueSingle(): void {
		const template = this.getTemplate();
		if (template === undefined) return;
		// #region doc:sequencer-single
		const message = template.replaceAll("#index", "1");
		const seq = this.getOwnerComponent().getMessageBoxSequencer();

		seq.handleMessage(message, this.buildOptions());
		this.refreshQueueDepth();
		// #endregion doc:sequencer-single
		this.logEvent(`Queued single message: "${message}"`);
	}

	public onQueue(): void {
		const seq = this.getOwnerComponent().getMessageBoxSequencer();
		seq.handleMessage("First message in the queue.", this.buildOptions());
		seq.handleMessage("Second message - shown after the first is closed.", this.buildOptions());
		seq.handleMessage("Third and final message.", this.buildOptions());
		this.refreshQueueDepth();
		this.logEvent("Queued 3 hardcoded messages");
	}

	/** Enqueues while the first box is open, which the modal overlay makes impossible by hand. */
	public onQueueThenLate(): void {
		const seq = this.getOwnerComponent().getMessageBoxSequencer();
		this.queueBatch(seq, 3, "Message #index");
		this.refreshQueueDepth();
		this.logEvent(`Queued 3 messages, one more follows in ${DELAY_MS / 1000} s`);
		this.later(() => {
			seq.handleMessage("Late arrival, queued behind the others.", this.buildOptions());
			this.refreshQueueDepth();
			this.logEvent("Late arrival queued while a box was open");
		}, DELAY_MS);
	}

	public onQueueThenClear(): void {
		const seq = this.getOwnerComponent().getMessageBoxSequencer();
		this.queueBatch(seq, 5, "Message #index");
		this.refreshQueueDepth();
		this.logEvent(`Queued 5 messages, clear() follows in ${DELAY_MS / 1000} s`);
		this.later(() => {
			// #region doc:sequencer-clear
			const dropped = seq.getQueueDepth();
			this.dropping(() => seq.clear());
			this.refreshQueueDepth();
			// #endregion doc:sequencer-clear
			this.logEvent(`clear() dropped ${dropped} waiting messages; the open box stays`);
		}, DELAY_MS);
	}

	/** Runs clear()/destroy() so the onClose of each dropped entry is not logged as a close. */
	private dropping(drop: () => void): void {
		this._dropping = true;
		try {
			drop();
		} finally {
			this._dropping = false;
		}
	}

	private cancelDestroyDemo(): void {
		if (!this._destroyDemo) return;
		const { seq, timer } = this._destroyDemo;
		this._destroyDemo = undefined;
		clearTimeout(timer);
		this.dropping(() => seq.destroy());
	}

	/** destroy() runs on a private instance only; destroying the component's would break the app. */
	public onQueueThenDestroy(): void {
		this.cancelDestroyDemo();
		const seq = this.createPrivateSequencer();
		this.queueBatch(seq, 3, "Message #index");
		this.logEvent(
			`Queued 3 messages on a private sequencer, destroy() follows in ${DELAY_MS / 1000} s`,
		);
		const timer = setTimeout(() => {
			this._destroyDemo = undefined;
			// #region doc:sequencer-destroy
			const dropped = seq.getQueueDepth();
			this.dropping(() => seq.destroy());
			// #endregion doc:sequencer-destroy
			this.logEvent(`destroy() closed the open box and dropped ${dropped} waiting messages`);
		}, DELAY_MS);
		this._destroyDemo = { seq, timer };
	}

	protected createPrivateSequencer(): LibMessageBoxSequencer {
		return new LibMessageBoxSequencer();
	}
}
