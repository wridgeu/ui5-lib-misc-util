> [Docs](../README.md) › Getting Started › Installation

# Installation & TypeScript Setup

## Installation

Install from npm:

```bash
npm install ui5-lib-misc-util
```

The package ships:

- TypeScript sources under `src/` for reference and extraction
- the prebuilt distributable under `resources/ui5/misc/util/`
- a package-root `.ui5/build-manifest.json` that points UI5 CLI to the built resources

If you previously mapped `ui5-lib-misc-util/dist/resources/` in middleware or a copy script, change it to `ui5-lib-misc-util/resources/`. The declaration entry point is now `index.d.ts`. UI5 module imports and the TypeScript `types` entry stay the same.

First, declare the library in your app `manifest.json`:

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

Then pick one of three setups:

### 1. Installed package + UI5 Tooling (default)

Recommended for published/runtime usage.

Keep the library in `manifest.json` and let UI5 Tooling resolve it from `node_modules`.

If your app build should copy the library resources into the app `dist/`, add the UI5 project name to [`builder.settings.includeDependency`](https://ui5.github.io/cli/v4/pages/Configuration/#include-dependencies):

```yaml
builder:
    settings:
        includeDependency:
            - ui5.misc.util
```

Notes:

- Use the UI5 project name `ui5.misc.util` here, not the npm package name `ui5-lib-misc-util`.
- `includeDependency` is a build concern. `ui5 serve` can resolve the installed UI5 dependency without it.
- UI5 CLI 4 reuses the prebuilt library. A JavaScript app can serve and build it without installing `ui5-tooling-transpile`.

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

### 2. Local source checkout + UI5 Tooling transpilation

Use this setup when your app resolves a workspace checkout of the library, as the demo does. The checkout has a source `ui5.yaml`. The published package uses the prebuilt resources described above.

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

- No `framework.libraries` entry is required for `ui5.misc.util`. This is a custom UI5 dependency, not a framework library.
- Keep using the `manifest.json` dependency shown above.
- If your app build should include the library resources in its own `dist/`, keep `builder.settings.includeDependency: [ui5.misc.util]` in addition to the transpile setup.

### 3. Static middleware escape hatch

Use static middleware only when you need to serve the prebuilt files from a separate mount. A regular npm dependency already participates in UI5 dependency resolution. To keep it out of that graph, install the library as a dev dependency instead.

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
              npmPackagePath: ui5-lib-misc-util/resources/ui5/misc/util
```

Notes:

- This is mainly a dev-server/runtime option.
- If you also need the library resources in the app build output, use mode 1 with `includeDependency` or copy them during deployment.

### Using the library on OpenUI5 1.120-1.126

On OpenUI5 1.120-1.126, themes do not declare SAP tokens on `:root` by default. As a result, `var(--sap*)` defaults fall back to `initial` (transparent backgrounds and missing borders). Choose one of three options:

1. **Upgrade to OpenUI5/SAPUI5 1.127+.** This is the cleanest path and requires no extra configuration.
2. **Opt into CSS variables via the bootstrap flag.** Add `data-sap-ui-xx-css-variables="true"` to `<script id="sap-ui-bootstrap">` in `index.html`. That flag tells the theme loader to load `css_variables.css`, which declares the `--sap*` properties. No `manifest.json` equivalent exists because UI5 reads this flag before instantiating any component. OpenUI5 1.127 removed this flag, so it applies only to 1.120-1.126.
3. **Ship literal-color override CSS for the state classes** (not `var(--sap*)`). Declare the stylesheet in `manifest.json` under `sap.ui5.resources.css`. Because the defaults fall back to transparent on 1.120-1.126, your override replaces them completely.

### Optional peer dependency for `barcode`

The `ui5.misc.util.barcode` module declares `bwip-js` (`^4.0.0`) as an optional peer dependency. It lazy-loads `"bwip-js/browser"` via `sap.ui.require` on first encode, so apps that do not use `barcode` pay zero bundle cost.

To use `Barcode` or `BwipJsEncoder` in your app:

```bash
npm install bwip-js
npm install -D ui5-tooling-modules
```

Add `ui5-tooling-modules-middleware` and `ui5-tooling-modules-task` to your app's `ui5.yaml` (see `packages/demo-app/ui5.yaml`). The module supports three production packaging patterns:

1. **Explicit injection (recommended for standalone and FLP):** Import `"bwip-js/browser"` in your Component or controller, pass `new BwipJsEncoder({ bwipjs })` into `BarcodeGenerator`, and attach it with `Barcode.setGenerator(...)`. `ui5-tooling-modules-task` detects the import and packages it into your Component's `thirdparty/` namespace (`addToNamespace: true`), which avoids cross-app collisions in SAP Fiori Launchpad.
2. **XML-only apps (`entryPoints`):** Use this pattern if your app declares `<barcode:Barcode />` in XMLViews without importing `"bwip-js/browser"` in TS or JS. Add `entryPoints: ["bwip-js/browser"]` and `addToNamespace: false` (plus `prependPathMappings: true` for FLP if needed) to `ui5-tooling-modules-task` in `ui5.yaml`. This ensures `sap.ui.require(["bwip-js/browser"])` resolves in the built bundle.
3. **Centrally hosted runtime (`providedDependencies`):** For FLP landscapes that host `bwip-js` centrally, list `providedDependencies: ["bwip-js"]` in `ui5-tooling-modules-task`. Map `"bwip-js"` via `sap.ui.loader.config({ paths: { "bwip-js": "/shared/bwip-js" } })`.

## TypeScript

Merge the entries for your UI5 distribution into `compilerOptions.types` in `tsconfig.json`. Keep any other types your app needs. Choose one UI5 distribution.

**OpenUI5**

```json
{
	"compilerOptions": {
		"types": ["@openui5/types", "jquery", "qunit", "ui5-lib-misc-util"]
	}
}
```

**SAPUI5**

```json
{
	"compilerOptions": {
		"types": ["@sapui5/types", "jquery", "qunit", "three", "ui5-lib-misc-util"]
	}
}
```

An explicit `types` list must include the globals that UI5 declarations reference when `skipLibCheck` is false. Both distributions use jQuery and QUnit. SAPUI5 also uses Three.js in `sap.ui.vk`. These entries load types only.

[`skipLibCheck`](https://www.typescriptlang.org/tsconfig/skipLibCheck.html) is optional. For faster local type checks, set it to `true` as in [SAP’s UI5 TypeScript walkthrough](https://github.com/SAP-samples/ui5-typescript-walkthrough/blob/main/packages/databinding/steps/01/tsconfig.json). TypeScript still checks how your app uses the library, but it can miss conflicts between declaration files. We recommend `skipLibCheck: false` in CI, especially when upgrading UI5 or TypeScript.
