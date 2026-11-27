import type MessageBox from "sap/m/MessageBox";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { Input$LiveChangeEvent } from "sap/m/Input";
import LibMessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";
import BaseController from "./BaseController";

type MessageBoxOptions = NonNullable<Parameters<typeof MessageBox.show>[1]>;

// Same limits as the StepInput in the view, which keeps an out-of-range typed value.
const MIN_COUNT = 1;
const MAX_COUNT = 10;
const DELAY_MS = 2000;

/**
 * @namespace demo.util.app.controller
 */
export default class MessageBoxSequencer extends BaseController {
	private _timers: ReturnType<typeof setTimeout>[] = [];
	private _privateSequencer: LibMessageBoxSequencer | undefined;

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
		this.getView()!.setModel(model, "playground");
		void this.getResourceBundle().then((bundle) =>
			model.setProperty("/boxTitle", bundle.getText("sequencerDefaultTitle")),
		);
	}

	public onExit(): void {
		this._timers.forEach(clearTimeout);
		this._timers = [];
		this._privateSequencer?.destroy();
		this._privateSequencer = undefined;
	}

	public onTemplateChange(event: Input$LiveChangeEvent): void {
		const value = event.getParameter("value") ?? "";
		(this.getView()!.getModel("playground") as JSONModel).setProperty(
			"/canQueue",
			value.trim() !== "",
		);
	}

	private later(callback: () => void, delay: number): void {
		this._timers.push(setTimeout(callback, delay));
	}

	private playground(): JSONModel {
		return this.getView()!.getModel("playground") as JSONModel;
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
	private buildOptions(): MessageBoxOptions {
		const model = this.playground();
		const icon = model.getProperty("/boxIcon") as string | undefined;
		const title = ((model.getProperty("/boxTitle") as string | undefined) ?? "").trim();
		return {
			...(icon && icon !== "NONE" ? { icon: icon as MessageBoxOptions["icon"] } : {}),
			...(title ? { title } : {}),
			onClose: (action: unknown) =>
				this.later(() => {
					this.refreshQueueDepth();
					const depth = this.playground().getProperty("/queueDepth") as number;
					this.logEvent(`Closed (action ${String(action)}), depth now ${depth}`);
				}, 0),
		};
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
			seq.clear();
			this.refreshQueueDepth();
			this.logEvent("clear() called: the open box stays, the waiting ones are dropped");
		}, DELAY_MS);
	}

	/** destroy() runs on a private instance only; destroying the component's would break the app. */
	public onQueueThenDestroy(): void {
		this._privateSequencer?.destroy();
		const seq = this.createPrivateSequencer();
		this._privateSequencer = seq;
		this.queueBatch(seq, 3, "Message #index");
		this.logEvent(
			`Queued 3 messages on a private sequencer, destroy() follows in ${DELAY_MS / 1000} s`,
		);
		this.later(() => {
			seq.destroy();
			this._privateSequencer = undefined;
			this.logEvent("destroy() called: the open box was closed, the queue dropped");
		}, DELAY_MS);
	}

	protected createPrivateSequencer(): LibMessageBoxSequencer {
		return new LibMessageBoxSequencer();
	}
}
