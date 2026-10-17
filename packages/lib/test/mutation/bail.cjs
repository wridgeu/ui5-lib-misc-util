// Loaded by run-engine-qunit.mjs under Stryker only: stop at the first failing
// test. Stryker stores a killed mutant's full test output in its report, so a
// complete failing run per mutant grows the report by hundreds of megabytes.

QUnit.on("testEnd", (test) => {
	if (test.status !== "failed") return;
	// QUnit runs on without yielding, so exit here and name the test ourselves.
	process.stdout.write(`not ok ${test.fullName.join(" > ")}: ${test.errors[0]?.message ?? ""}\n`);
	process.exit(1);
});
