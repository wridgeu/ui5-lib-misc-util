import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkDtsSource } from "./check-dist-dts.mjs";

describe("check-dist-dts", () => {
	it("catches default-exported and named-exported constants that collapsed to any", () => {
		const dts = `
declare module "ui5/misc/util/example/ExampleRenderer" {
    const logger: any;
    const ExampleRenderer: any;
    export const helper: any;
    export default ExampleRenderer;
}
`;
		const violations = checkDtsSource("example/ExampleRenderer.d.ts", dts);
		assert.deepEqual(
			violations.map((v) => v.name),
			["ExampleRenderer", "helper"],
		);
	});

	it("catches static renderer: any on exported control classes while ignoring typed renderers and private locals", () => {
		const badControl = `
declare module "ui5/misc/util/example/BadControl" {
    const logger: any;
    export default class BadControl {
        static readonly renderer: any;
    }
}
`;
		assert.deepEqual(
			checkDtsSource("example/BadControl.d.ts", badControl).map((v) => v.name),
			["BadControl.renderer"],
		);

		const goodControl = `
declare module "ui5/misc/util/example/GoodControl" {
    import type GoodRenderer from "./GoodRenderer";
    const logger: any;
    export default class GoodControl {
        static readonly renderer: typeof GoodRenderer;
    }
}
`;
		assert.deepEqual(checkDtsSource("example/GoodControl.d.ts", goodControl), []);
	});
});
