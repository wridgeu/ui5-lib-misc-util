import assert from "node:assert/strict";
import { test } from "node:test";
import { withoutWorkspaceSelectors } from "./npm-workspace-env.mjs";

test("nested npm commands select only their working directory", () => {
	const preserved = { PATH: "bin", npm_config_offline: "true" };
	const env = {
		...preserved,
		npm_config_workspace: "packages/lib",
		NPM_CONFIG_WORKSPACES: "true",
		npm_config_include_workspace_root: "true",
		"NPM_CONFIG_INCLUDE-WORKSPACE-ROOT": "true",
	};
	assert.deepEqual(withoutWorkspaceSelectors(env), preserved);
	assert.equal(env.npm_config_workspace, "packages/lib");
});
