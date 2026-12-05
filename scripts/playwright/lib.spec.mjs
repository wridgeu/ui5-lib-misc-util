import testsuite from "../../packages/lib/test/qunit/testsuite.qunit.ts";
import { registerQUnitSuite } from "./qunit-runner.mjs";
import { SUITES } from "./qunit-shared.mjs";

registerQUnitSuite("lib QUnit", testsuite, SUITES.lib.testSuite);
