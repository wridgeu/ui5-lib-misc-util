import { runFuzz } from "../../../shared/engine-fuzz-core";

const SEEDS = [1, 42, 1337];
const ITERATIONS_PER_SEED = 500;

QUnit.module("GridEngine - fuzz (sampled)");

for (const seed of SEEDS) {
	QUnit.test(
		`seed ${seed}: ${ITERATIONS_PER_SEED} iterations pass all invariants`,
		(assert: Assert) => {
			const { passed, failed, firstFailure } = runFuzz(seed, ITERATIONS_PER_SEED);
			if (firstFailure) {
				assert.ok(
					false,
					`seed=${seed} iteration=${firstFailure.iteration}: ${firstFailure.reason}\n` +
						`input=${JSON.stringify(firstFailure.input)}`,
				);
			}
			assert.strictEqual(failed, 0, `no failures (passed ${passed}/${ITERATIONS_PER_SEED})`);
		},
	);
}
