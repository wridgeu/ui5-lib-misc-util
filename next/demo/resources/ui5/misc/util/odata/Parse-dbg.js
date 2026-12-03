sap.ui.define([], function () {
  "use strict";

  /**
   * Turns an untyped response into a typed value. Either a Standard Schema, or
   * a function that returns the value or throws. A function can also be an
   * explicit unchecked cast, `(data) => data as Order`, which keeps the
   * assertion visible at the call site.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * The type a {@link Parser} produces. The Standard Schema branch is checked
   * first because some schemas (ArkType) are also callable. Async function
   * parsers are unwrapped via `Awaited<O>`.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * Rejection reason when a Standard Schema reports issues.
   *
   * Defined per-module (separate from `websocket`'s `SchemaValidationError`) so
   * each module remains independently extractable with no cross-module imports.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */
  class SchemaValidationError extends Error {
    issues;
    constructor(label, issues) {
      super(`${label}: response failed schema validation: ${issues.map(i => i.message).join("; ")}`);
      this.name = "SchemaValidationError";
      this.issues = issues;
    }
  }

  /**
   * Applies `parse`: a Standard Schema is validated (asynchronous ones are awaited), a function is called.
   *
   * @internal
   */
  async function runParser(parse, data, label) {
    if (!("~standard" in parse)) return parse(data);
    const result = await parse["~standard"].validate(data);
    if (result.issues) throw new SchemaValidationError(label, result.issues);
    return result.value;
  }
  var __exports = {
    __esModule: true
  };
  __exports.SchemaValidationError = SchemaValidationError;
  __exports.runParser = runParser;
  return __exports;
});
//# sourceMappingURL=Parse-dbg.js.map
