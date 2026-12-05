> [Docs](../README.md) › Getting Started › Installation

# Installation & TypeScript Setup

## Installation

Install from npm:

```bash
npm install ui5-lib-misc-util
```

The package ships:

- the UI5 source project (`src/`, `ui5.yaml`) for source-first development
- the prebuilt distributable under `dist/resources/ui5/misc/util/`
- build metadata under `dist/.ui5/build-manifest.json`

Pick one of three setups:

Before choosing a mode, declare the library in your app `manifest.json`:

```json
{
	"sap.ui5": {
		"dependencies": {
			"libs": {
				"ui5.misc.util": {}
			}
		}
	}
}
```

### 1. Installed package + UI5 Tooling (default)

Recommended for published/runtime usage.

Keep the library in `manifest.json` and let UI5 Tooling resolve it from `node_modules`.

If your app build should copy the library resources into the app `dist/`, add the UI5 project name to `builder.settings.includeDependency`:

```yaml
builder:
  settings:
    includeDependency:
      - ui5.misc.util
```

Notes:

- Use the UI5 project name `ui5.misc.util` here, not the npm package name `ui5-lib-misc-util`.
- `includeDependency` is a build concern. `ui5 serve` can resolve the installed UI5 dependency without it.
- The packaged build manifest exists so the distributable can be reused as a build result in dist-based setups instead of always rebuilding from source.

If you deploy the built app to a plain static server while bootstrapping UI5 from CDN, also map the library namespace to the copied `resources/` folder:

```html
<script
	id="sap-ui-bootstrap"
	src="https://sdk.openui5.org/resources/sap-ui-core.js"
	data-sap-ui-resource-roots='{
    "my.app": "./",
    "ui5.misc.util": "./resources/ui5/misc/util/"
  }'
	data-sap-ui-on-init="module:sap/ui/core/ComponentSupport"
	data-sap-ui-async="true"
></script>
```

### 2. Source package + UI5 Tooling transpilation

Recommended for monorepos and local development when you want to work against the library source instead of the prebuilt distributable.

Enable dependency transpilation in the dev server middleware (the build task ignores `transpileDependencies`):

```yaml
builder:
  customTasks:
    - name: ui5-tooling-transpile-task
      afterTask: replaceVersion
      configuration:
        transformTypeScript:
          allowDeclareFields: true
server:
  customMiddleware:
    - name: ui5-tooling-transpile-middleware
      afterMiddleware: compression
      configuration:
        transpileDependencies: true
        transformTypeScript:
          allowDeclareFields: true
```

Notes:

- No `framework.libraries` entry is required for `ui5.misc.util`; this is a custom UI5 dependency, not a framework library.
- Keep using the `manifest.json` dependency shown above.
- If your app build should include the library resources in its own `dist/`, keep `builder.settings.includeDependency: [ui5.misc.util]` in addition to the transpile setup.

### 3. Static middleware escape hatch

Use this when you want explicit runtime serving from the dependency's distributable and do not want the dependency to participate in your app's UI5 dependency resolution.

```bash
npm install -D ui5-middleware-servestatic
```

```yaml
server:
  customMiddleware:
    - name: ui5-middleware-servestatic
      afterMiddleware: compression
      mountPath: /resources/ui5/misc/util/
      configuration:
        npmPackagePath: ui5-lib-misc-util/dist/resources/ui5/misc/util
```

Notes:

- This is mainly a dev-server/runtime option.
- If you need the library resources inside the app build output as well, prefer mode 1 with `includeDependency`, or copy the resources explicitly as part of your deployment process.

### Using the library on OpenUI5 1.120-1.126

Pre-1.127, the SAP theme tokens are not declared on `:root` by default, so the `var(--sap*)` references in the library defaults fall back to `initial` (transparent backgrounds, missing borders). Three options:

1. **Upgrade to OpenUI5/SAPUI5 1.127+.** Cleanest path; nothing else to configure.
2. **Opt into CSS variables via the bootstrap flag.** Add `data-sap-ui-xx-css-variables="true"` to the `<script id="sap-ui-bootstrap">` tag in `index.html`. The flag instructs the theme loader to additionally load `css_variables.css`, which declares the `--sap*` properties. There is no `manifest.json` equivalent: the flag is consumed before any component is instantiated. The flag was removed in 1.127; it only exists on 1.120-1.126.
3. **Ship literal-color override CSS for the state classes** (not `var(--sap*)`). Declare via `manifest.json > sap.ui5.resources.css`. Because the defaults fall back to transparent on pre-1.127, the override replaces them entirely.

### Optional peer dependency for `barcode`

The `ui5.misc.util.barcode` module declares `bwip-js` (`^4.0.0`) as an optional peer dependency and lazy-loads `"bwip-js/browser"` via `sap.ui.require` on first encode, so apps that do not use `barcode` pay zero bundle cost.

To use `Barcode` or `BwipJsEncoder` in your app:

```bash
npm install bwip-js
npm install -D ui5-tooling-modules
```

Add `ui5-tooling-modules-middleware` and `ui5-tooling-modules-task` to your app's `ui5.yaml` (see `packages/demo-app/ui5.yaml`). Three production packaging patterns are supported:

1. **Explicit injection (recommended for standalone and FLP):** Import `"bwip-js/browser"` in your Component or controller, pass `new BwipJsEncoder({ bwipjs })` into `BarcodeGenerator`, and attach it with `Barcode.setGenerator(...)`. `ui5-tooling-modules-task` detects the import automatically and packages it into your Component's `thirdparty/` namespace (`addToNamespace: true`), avoiding cross-app collisions in SAP Fiori Launchpad.
2. **XML-only apps (`entryPoints`):** If your app only declares `<barcode:Barcode />` in XMLViews without importing `"bwip-js/browser"` in TS/JS, add `entryPoints: ["bwip-js/browser"]` and `addToNamespace: false` (optionally with `prependPathMappings: true` for FLP) to `ui5-tooling-modules-task` in your app's `ui5.yaml` so `sap.ui.require(["bwip-js/browser"])` resolves in the built bundle.
3. **Centrally hosted runtime (`providedDependencies`):** For FLP landscapes hosting `bwip-js` once centrally, list `providedDependencies: ["bwip-js"]` in `ui5-tooling-modules-task` and map `"bwip-js"` via `sap.ui.loader.config({ paths: { "bwip-js": "/shared/bwip-js" } })`.

## TypeScript

Add the package to your `tsconfig.json` types:

```json
{
	"compilerOptions": {
		"types": ["@openui5/types", "ui5-lib-misc-util"]
	}
}
```

`@sapui5/types` works as well.
