> [Docs](../README.md) › Getting Started › Installation

# Installation & TypeScript Setup

## Installation

The published library requires Node.js 24 or newer. Repository scripts use `import.meta.main` and require Node.js 24.2 or newer. For an application outside this repository, install the library from npm.

```bash
npm install ui5-lib-misc-util
```

The demo in this repository uses the local workspace dependency. It can run before the first library build.

In both cases, declare the library in your application's `webapp/manifest.json`. UI5 CLI handles the separate `.ui5/build-manifest.json` file automatically.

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

### Where UI5 CLI finds the library

**The library's build directory becomes the npm package root.** The build manifest stays beside `resources/` in the same relative location throughout packaging.

| Context               | UI5 configuration                                         | Library files                               |
| --------------------- | --------------------------------------------------------- | ------------------------------------------- |
| Workspace demo        | `packages/lib/ui5.yaml`                                   | `packages/lib/src/`                         |
| Library build output  | `packages/lib/dist/.ui5/build-manifest.json`              | `packages/lib/dist/resources/`              |
| Installed npm package | `node_modules/ui5-lib-misc-util/.ui5/build-manifest.json` | `node_modules/ui5-lib-misc-util/resources/` |

For maintainers, `npm run build` runs [`ui5 build --create-build-manifest`](https://ui5.github.io/cli/v4/pages/CLI/#ui5-build) in the library. Running `npm pack ./packages/lib/dist` from the repository root packages that directory's contents. The generated manifest's `paths.src` stays set to `resources`. No path rewrite is needed.

Keep the generated manifest under `dist/`. Copying it to `packages/lib/.ui5/` would make UI5 CLI prefer the build manifest over the workspace's `ui5.yaml`, so the demo could miss source edits. Application developers never need to copy it into their app or `src/`.

### 1. Installed package + UI5 Tooling (default)

Run `ui5 serve` in your app. UI5 CLI 4 serves the prebuilt JavaScript and CSS from the installed package. JavaScript apps need no TypeScript transpiler for this library.

TypeScript reads `index.d.ts`, which exposes the UI5 module names. Declarations sit beside the JavaScript in `resources/`. Their maps point to the original TypeScript files in `src/` for editor navigation.

If your app build should copy the library resources into the app `dist/`, add the UI5 project name to [`builder.settings.includeDependency`](https://ui5.github.io/cli/v4/pages/Configuration/#include-dependencies):

```yaml
builder:
    settings:
        includeDependency:
            - ui5.misc.util
```

With this setting, `ui5 build` copies the library into your application's `dist/resources/ui5/misc/util/`. The development server works without `includeDependency`.

If you previously mapped `ui5-lib-misc-util/dist/resources/` in middleware or a copy script, change it to `ui5-lib-misc-util/resources/`. UI5 module imports and the TypeScript `types` entry stay the same.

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

#### Keeping production deployments small

If your deployment already provides `ui5.misc.util` at a shared URL, omit it from `includeDependency` and configure the runtime resource root for that URL. Otherwise, include the library and keep its runtime files with the app.

Declaration maps are separate files. They are already absent from `library-preload.js`. [Preload filters](https://ui5.github.io/cli/v4/pages/Configuration/#library-preload-generation) control bundle contents. When you [include a dependency](https://ui5.github.io/cli/v4/pages/CLI/#ui5-build), UI5 CLI also copies its prebuilt resources into `dist/`. In UI5 CLI 4.0.71 and 4.1.0, the app's `builder.resources.excludes` filtered the app's own files and left the prebuilt library intact.

To reduce the deployed files, apply the following exclusions in your archive or deployment tool, relative to the app's `dist/`. Choose only the rows you need.

| Exclude                                 | Effect                                                                |
| --------------------------------------- | --------------------------------------------------------------------- |
| `resources/ui5/misc/util/**/*.d.ts.map` | Omit TypeScript declaration maps only.                                |
| `resources/ui5/misc/util/**/*.d.ts`     | Omit type declarations, including generated control types.            |
| `resources/ui5/misc/util/**/*.js.map`   | Omit JavaScript source maps if you don't need browser source mapping. |

Keep the installed package in `node_modules` intact for editor navigation. The original TypeScript in `src/` stays outside the app build.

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

Use static middleware only when you need to serve the prebuilt files from a separate mount. UI5 CLI also discovers libraries in the root app’s `devDependencies`. Moving the library there does not exclude it from the UI5 dependency graph.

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

Use TypeScript 5 or newer with `moduleResolution` set to `bundler`, `node16` or `nodenext`. The library uses [package imports](https://www.typescriptlang.org/tsconfig/resolvePackageJsonImports.html) internally to connect UI5 names to their declarations. Leave `resolvePackageJsonImports` enabled. If your app uses legacy `"node"` or `"node10"` resolution, switch to `"bundler"` with `"module": "ESNext"` for a UI5 app. Keep importing modules by their UI5 names.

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
