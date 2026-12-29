#!/usr/bin/env node
// Full-scale GridEngine fuzz harness: 5 seeds x 25 000 iterations.
// Run via `npm run test:fuzz`; register.mjs maps the UI5 specifiers.

import { runFuzz } from "../shared/engine-fuzz-core.ts";

const SEEDS = [1, 42, 1337, 2718, 31415];
const ITERATIONS = 25_000;

let totalFailed = 0;
const startAll = Date.now();

for (const seed of SEEDS) {
	const start = Date.now();
	const { passed, failed, firstFailure } = runFuzz(seed, ITERATIONS);
	const elapsed = Date.now() - start;
	const throughput = elapsed > 0 ? Math.round(ITERATIONS / (elapsed / 1000)) : 0;
	process.stdout.write(
		`seed=${seed}: passed=${passed} failed=${failed} (${elapsed}ms, ${throughput} it/s)\n`,
	);
	if (failed > 0 && firstFailure) {
		process.stdout.write(
			`  first failure at iteration ${firstFailure.iteration}: ${firstFailure.reason}\n`,
		);
		process.stdout.write(`  input: ${JSON.stringify(firstFailure.input)}\n`);
		totalFailed += failed;
	}
}

const totalElapsed = Date.now() - startAll;
process.stdout.write(
	`\ntotal: ${SEEDS.length * ITERATIONS} iterations, ${totalFailed} failures, ${totalElapsed}ms\n`,
);
process.exit(totalFailed === 0 ? 0 : 1);
