import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import manifest from "../package.json" with { type: "json" };

test("install scripts are reviewed across platforms, including optional dependencies", () => {
	/** @type {Record<string, boolean>} */
	const policy = manifest.allowScripts;
	/** @type {{packages: Record<string, { hasInstallScript?: boolean, version?: string }>}} */
	const lockfile = JSON.parse(
		readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"),
	);
	// npm only checks dependencies that can run on the installing platform.
	for (const [location, entry] of Object.entries(lockfile.packages)) {
		if (!entry.hasInstallScript || !location.includes("node_modules/")) continue;
		const name = location.split("node_modules/").at(-1);
		assert.ok(name && entry.version, location);
		const spec = `${name}@${entry.version}`;
		assert.ok(
			typeof policy[spec] === "boolean" || policy[name] === false,
			`Review ${spec} before installing. Only exact versions may run scripts.`,
		);
	}
});
