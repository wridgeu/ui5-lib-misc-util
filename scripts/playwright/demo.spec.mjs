import testsuite from "../../packages/demo-app/webapp/test-resources/demo/util/app/testsuite.qunit.ts";
import { registerQUnitSuite } from "./qunit-runner.mjs";
import { SUITES } from "./qunit-shared.mjs";

registerQUnitSuite("demo-app QUnit", testsuite, SUITES.demo.testSuite);
