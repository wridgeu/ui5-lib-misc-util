import MessageType from "sap/ui/core/message/MessageType";
import type JSONModel from "sap/ui/model/json/JSONModel";
import EwmPackstation from "demo/util/app/controller/EwmPackstation.controller";
import type {
	EwmPackAction,
	ShippingHandlingUnit,
	SourceHandlingUnit,
} from "demo/util/app/model/ewmPackstation";
import type { ExecuteResult } from "ui5/misc/util/actions/ActionState";

const CONTROLLER_NAME = "demo.util.app.controller.EwmPackstation";

const sampleSourceHu: SourceHandlingUnit = {
	warehouse: "1710",
	huId: "HU-TOTE-1710-01",
	workCenter: "PK01",
	sourceStorageBin: "PK01-IN-01",
	stagingBin: "GI-ZONE-01",
	packagingMaterial: "KLT-6040-DIV6",
	packagingMaterialDesc: "Divided Tote",
	columns: 3,
	rows: 2,
	warehouseOrder: "20000101",
	outboundDeliveryOrder: "80001042",
	customerName: "ACME Industrial GmbH",
	carrier: "DHL Express",
	deliveryType: "EXPRESS",
	route: "DE-SOUTH-01",
	status: "OPEN",
	compartments: [
		{
			logPos: 11,
			columnSpan: 1,
			rowSpan: 1,
			product: "MAT-VALVE-25",
			productDescription: "Brass Ball Valve DN25",
			batch: "B2604A",
			sled: "2028-06-30",
			availableQuantity: 12,
			unitOfMeasure: "EA",
			stockBlocked: false,
		},
		{
			logPos: 12,
			columnSpan: 1,
			rowSpan: 1,
			product: "MAT-SEAL-KIT",
			productDescription: "EPDM O-Ring Seal Kit",
			batch: "B2605C",
			sled: "2027-11-30",
			availableQuantity: 20,
			unitOfMeasure: "EA",
			stockBlocked: false,
		},
	],
	tasks: [
		{
			warehouseTask: "30000101",
			sourceHu: "HU-TOTE-1710-01",
			warehouseOrder: "20000101",
			outboundDeliveryOrder: "80001042",
			activityType: "PICK",
			sourceLogPos: 11,
			product: "MAT-VALVE-25",
			productDescription: "Brass Ball Valve DN25",
			ean: "4006381333931",
			batch: "B2604A",
			sled: "2028-06-30",
			targetQuantity: 3,
			packedQuantity: 0,
			unitOfMeasure: "EA",
			unitWeight: 1.25,
			weightUnit: "KG",
			footprintX: 2,
			footprintY: 1,
			status: "OPEN",
			exceptionCode: "",
			exceptionNote: "",
		},
		{
			warehouseTask: "30000102",
			sourceHu: "HU-TOTE-1710-01",
			warehouseOrder: "20000101",
			outboundDeliveryOrder: "80001042",
			activityType: "PICK",
			sourceLogPos: 12,
			product: "MAT-SEAL-KIT",
			productDescription: "EPDM O-Ring Seal Kit",
			ean: "4006381333948",
			batch: "B2605C",
			sled: "2027-11-30",
			targetQuantity: 2,
			packedQuantity: 0,
			unitOfMeasure: "EA",
			unitWeight: 0.35,
			weightUnit: "KG",
			footprintX: 1,
			footprintY: 1,
			status: "OPEN",
			exceptionCode: "",
			exceptionNote: "",
		},
	],
};

const sampleShipHu: ShippingHandlingUnit = {
	warehouse: "1710",
	shippingHu: "HU-SHP-1710-001",
	outboundDeliveryOrder: "80001042",
	packagingMaterial: "CART-M",
	packagingMaterialDesc: "Medium Carton",
	tareWeight: 0.45,
	netWeight: 1.25,
	grossWeight: 1.7,
	maxWeight: 15,
	weightUnit: "KG",
	gridCols: 4,
	gridRows: 3,
	weighed: true,
	labelPrinted: true,
	isClosed: false,
	stagingTask: "",
	stagingBin: "",
	lastChangedBy: "PACK-OP-01",
	etag: 'W/"2-O-W-L-1.700"',
	items: [
		{
			itemNumber: "0010",
			warehouseTask: "30000101",
			sourceHu: "HU-TOTE-1710-01",
			sourceLogPos: 11,
			product: "MAT-VALVE-25",
			productDescription: "Brass Ball Valve DN25",
			batch: "B2604A",
			quantity: 1,
			unitOfMeasure: "EA",
			netWeight: 1.25,
			weightUnit: "KG",
			gridColumn: 1,
			gridRow: 1,
			columnSpan: 2,
			rowSpan: 1,
		},
	],
};

type Internals = {
	wsModel: JSONModel;
	focusHandler: { set(...args: unknown[]): void; clear(): void };
	actions: {
		getModel(): JSONModel;
		execute(id: EwmPackAction, arg?: unknown): Promise<ExecuteResult>;
	};
};

function setup(sandbox: sinon.SinonSandbox) {
	const controller = new EwmPackstation(CONTROLLER_NAME);
	const internals = controller as unknown as Internals;
	const handleHttpError = sandbox.stub();
	const showSuccess = sandbox.stub();
	const showInfo = sandbox.stub();
	const showWarning = sandbox.stub();
	const close = sandbox.stub();
	const destroy = sandbox.stub();
	const dialog = { afterClose: undefined as (() => void) | undefined };
	const provider = {
		once(event: string) {
			if (event === "afterClose") {
				return new Promise<void>((resolve) => {
					dialog.afterClose = resolve;
				});
			}
			return Promise.resolve();
		},
		close,
		destroy,
	};
	const open = sandbox.stub().returns(provider);
	let routeHandler: ((event: { getParameter(name: string): string }) => void) | undefined;
	let routeThis: unknown;
	const router = {
		attachRouteMatched: sandbox.stub().callsFake((fn: typeof routeHandler, ctx: unknown) => {
			routeHandler = fn;
			routeThis = ctx;
		}),
		detachRouteMatched: sandbox.stub(),
	};
	const read = sandbox.stub();
	const callFunction = sandbox.stub();
	sandbox.stub(controller, "getView").returns({ setModel: () => undefined } as never);
	sandbox.stub(controller, "getRouter").returns(router as never);
	sandbox.stub(controller, "getOwnerComponent").returns({
		getMessageHandler: () => ({ handleHttpError, showSuccess, showInfo, showWarning }),
		getDialogManager: () => ({ open }),
		getEwmPackstationService: () => ({ read, callFunction }),
	} as never);
	sandbox
		.stub(controller as unknown as { getResourceBundle(): Promise<unknown> }, "getResourceBundle")
		.resolves({ getText: (key: string, args: string[] = []) => [key, ...args].join("|") });
	controller.onInit();
	const focus = sandbox.stub(internals.focusHandler, "set");
	const clearFocus = sandbox.stub(internals.focusHandler, "clear");
	const matchRoute = (name: string) => {
		routeHandler?.call(routeThis, { getParameter: () => name });
	};
	return {
		controller,
		internals,
		read,
		callFunction,
		handleHttpError,
		showSuccess,
		showInfo,
		showWarning,
		open,
		close,
		destroy,
		dialog,
		focus,
		clearFocus,
		matchRoute,
	};
}

QUnit.module("EwmPackstation controller");

QUnit.test(
	"scanning a Source HU loads tote, auto-selects first open task, and refocuses scanner",
	async function (this: sinon.SinonSandbox, assert) {
		const env = setup(this);
		env.read.onFirstCall().resolves(sampleSourceHu);
		env.read.onSecondCall().resolves([sampleShipHu]);

		await env.internals.actions.execute("scan", "HU-TOTE-1710-01");

		assert.strictEqual(env.internals.wsModel.getProperty("/selectedTaskId"), "30000101");
		assert.strictEqual(env.internals.wsModel.getProperty("/selectedCompartmentKey"), "11");
		assert.strictEqual(env.internals.wsModel.getProperty("/activeShipHuId"), "HU-SHP-1710-001");
		assert.ok(env.focus.calledWith("workstationScanInput"), "refocuses scanner after load");
		env.controller.onExit();
	},
);

QUnit.test(
	"bidirectional sync between CompartmentGrid press and task table selection",
	async function (this: sinon.SinonSandbox, assert) {
		const env = setup(this);
		env.read.onFirstCall().resolves(sampleSourceHu);
		env.read.onSecondCall().resolves([sampleShipHu]);
		await env.internals.actions.execute("scan", "HU-TOTE-1710-01");

		const preventDefault = this.stub();
		env.controller.onCompartmentPress({
			getParameter: (name: string) => (name === "key" ? "12" : true),
			preventDefault,
		} as never);
		assert.strictEqual(
			env.internals.wsModel.getProperty("/selectedTaskId"),
			"30000102",
			"clicking compartment #12 selects task 30000102",
		);
		assert.ok(preventDefault.notCalled, "valid task compartment is not vetoed");

		env.controller.onCompartmentPress({
			getParameter: (name: string) => (name === "key" ? "22" : true),
			preventDefault,
		} as never);
		assert.ok(preventDefault.calledOnce, "non-task compartment press is vetoed via preventDefault");
		assert.strictEqual(
			env.internals.wsModel.getProperty("/selectedTaskId"),
			"30000102",
			"active pick target remains locked after veto",
		);

		env.controller.onTaskSelectionChange({
			getParameter: () => ({
				getBindingContext: () => ({ getProperty: () => "30000101" }),
			}),
		} as never);
		assert.strictEqual(
			env.internals.wsModel.getProperty("/selectedCompartmentKey"),
			"11",
			"selecting row 30000101 highlights compartment #11",
		);
		env.controller.onExit();
	},
);

QUnit.test(
	"creating a Shipping HU opens DialogManager modal and refocuses scanner on afterClose",
	async function (this: sinon.SinonSandbox, assert) {
		const env = setup(this);
		env.read.onFirstCall().resolves(sampleSourceHu);
		env.read.onSecondCall().resolves([]);
		await env.internals.actions.execute("scan", "HU-TOTE-1710-01");

		env.focus.resetHistory();
		env.controller.onOpenCreateShippingHu();
		assert.ok(env.open.calledOnce, "opens CreateShippingHu modal");

		env.callFunction.resolves(sampleShipHu);
		await env.internals.actions.execute("createShippingHu");
		assert.ok(env.close.calledOnce, "closes modal after creation");
		assert.strictEqual(env.internals.wsModel.getProperty("/activeShipHuId"), "HU-SHP-1710-001");

		env.dialog.afterClose?.();
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 0);
		});
		assert.ok(env.focus.calledWith("workstationScanInput"), "refocuses scanner after modal closes");
		env.controller.onExit();
	},
);

QUnit.test(
	"CloseShippingHU sends If-Match, handles 412 conflict, and recovers on Reload HU",
	async function (this: sinon.SinonSandbox, assert) {
		const env = setup(this);
		env.read.onFirstCall().resolves(sampleSourceHu);
		env.read.onSecondCall().resolves([sampleShipHu]);
		await env.internals.actions.execute("scan", "HU-TOTE-1710-01");

		env.callFunction.rejects({ statusCode: "412" });
		await env.internals.actions.execute("closeHu");

		assert.strictEqual(
			env.callFunction.firstCall.args[1].eTag,
			sampleShipHu.etag,
			"sends current ETag as If-Match",
		);
		assert.strictEqual(env.internals.wsModel.getProperty("/stale"), true, "marks HU stale on 412");
		assert.strictEqual(
			env.handleHttpError.firstCall.args[2].type,
			MessageType.Warning,
			"412 is shown as recoverable warning",
		);
		assert.strictEqual(
			env.internals.actions.getModel().getProperty("/closeHu/reason"),
			"ewmPackstation.reason.reloadFirst",
			"closeHu explains reloadFirst while stale (explainWhenDisabled keeps button pressable)",
		);
		assert.strictEqual(
			await env.internals.actions.execute("closeHu"),
			"blocked",
			"closeHu execution is blocked while stale",
		);

		const refreshed: ShippingHandlingUnit = { ...sampleShipHu, etag: 'W/"3-O-W-L-1.700"' };
		env.read.onThirdCall().resolves(refreshed);
		await env.internals.actions.execute("reloadHu");
		assert.strictEqual(
			env.internals.wsModel.getProperty("/stale"),
			false,
			"reload clears stale flag",
		);
		assert.strictEqual(
			env.internals.actions.getModel().getProperty("/closeHu/reason"),
			"",
			"closeHu reason cleared after reload",
		);
		env.controller.onExit();
	},
);

QUnit.test(
	"scanning a product EAN selects matching open task and confirms +1 Pick & Pack",
	async function (this: sinon.SinonSandbox, assert) {
		const env = setup(this);
		env.read.onCall(0).resolves(sampleSourceHu);
		env.read.onCall(1).resolves([sampleShipHu]);
		await env.internals.actions.execute("scan", "HU-TOTE-1710-01");

		env.callFunction.resolves(sampleSourceHu.tasks[1]);
		env.read.onCall(2).resolves(sampleSourceHu);
		env.read.onCall(3).resolves([sampleShipHu]);
		await env.internals.actions.execute("scan", "4006381333948");

		assert.strictEqual(env.callFunction.firstCall.args[0], "/ConfirmPickPackTask");
		assert.strictEqual(env.callFunction.firstCall.args[1].urlParameters.WarehouseTask, "30000102");
		assert.strictEqual(env.callFunction.firstCall.args[1].urlParameters.Quantity, "1.000");
		env.controller.onExit();
	},
);

QUnit.test(
	"404 scan error refocuses scanner when MessageBox closes and route leave resets state",
	async function (this: sinon.SinonSandbox, assert) {
		const env = setup(this);
		env.read.rejects({ statusCode: 404 });
		await env.internals.actions.execute("scan", "HU-TOTE-9999-99");

		assert.ok(env.handleHttpError.calledOnce, "reports 404 via MessageHandler");
		env.focus.resetHistory();
		env.handleHttpError.firstCall.args[2].onClose?.();
		assert.ok(env.focus.calledWith("workstationScanInput"), "refocuses scanner on error close");

		env.matchRoute("overview");
		assert.ok(env.clearFocus.calledOnce, "clears focus queue on route leave");
		assert.strictEqual(
			env.internals.wsModel.getProperty("/sourceHu"),
			null,
			"resets workstation data",
		);
		env.controller.onExit();
	},
);

QUnit.test(
	"unpacking a packed item calls UnpackShippingItem, refreshes workstation, and refocuses scanner",
	async function (this: sinon.SinonSandbox, assert) {
		const env = setup(this);
		env.read.onCall(0).resolves(sampleSourceHu);
		env.read.onCall(1).resolves([sampleShipHu]);
		await env.internals.actions.execute("scan", "HU-TOTE-1710-01");

		env.callFunction.resolves({ ...sampleShipHu, netWeight: 0, grossWeight: 0.45, items: [] });
		env.read.onCall(2).resolves(sampleSourceHu);
		env.read.onCall(3).resolves([{ ...sampleShipHu, netWeight: 0, grossWeight: 0.45, items: [] }]);
		env.focus.resetHistory();

		await env.internals.actions.execute("unpackItem", sampleShipHu.items[0]);

		assert.strictEqual(env.callFunction.firstCall.args[0], "/UnpackShippingItem");
		assert.strictEqual(env.callFunction.firstCall.args[1].urlParameters.ItemNumber, "0010");
		assert.ok(env.focus.calledWith("workstationScanInput"), "refocuses scanner after unpack");
		env.controller.onExit();
	},
);
