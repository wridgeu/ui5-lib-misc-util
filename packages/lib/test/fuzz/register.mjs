// Preload script: registers the ESM loader hook. Wired in via
// `node --import ./register.mjs`. The hook (loader.mjs) rewrites
// `sap/base/Log` and `ui5/misc/util/*` specifiers so the engine and
// fuzz-core can be imported under plain Node without the UI5 AMD
// runtime.
//
// The 3-file split (register / loader / stub) is Node 22's canonical
// ESM-loader pattern: `register()` must run before any application
// import resolves, which is exactly what `--import` provides.

import { register } from "node:module";

register("./loader.mjs", import.meta.url);
