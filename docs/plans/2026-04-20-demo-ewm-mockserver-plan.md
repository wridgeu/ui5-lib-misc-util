---
status: completed
date: 2026-04-20
related_spec: docs/specs/2026-04-20-demo-ewm-mockserver-design.md
note: Plan executed and shipped. WebSocket portion deferred to plan 2026-04-22-websocket-layered-redesign-plan.
---

# demo-app: EWM OData V2/V4 mock + messaging/promisifier demos (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a local OData V2 and V4 mock backend to `packages/demo-app` themed after the SAP EWM `WAREHOUSEORDER_0001` A2X service, plus two new demo views exercising `MessageHandler.attachToModel`, `ODataV2ModelPromisifier`, `DialogManager` composition, and `ControlMessageProcessor` client validation.

**Architecture:** `@sap-ux/ui5-middleware-fe-mockserver` mounts two services (V2 + V4) from `packages/demo-app/webapp/mockdata/{v2,v4}/`. Per-entity handler files plug Layer C synthesis, custom parser header emission, batch validation rejection, and function-import behaviour into the mockserver request lifecycle. Two new views (`MessagingOData`, `ODataPromisifier`) render V2/V4 panels side by side. The custom-dispatcher scenario routes into a `DialogManager`-owned fragment to exercise multi-module composition.

**Tech Stack:** UI5 1.127 (TypeScript), `@sap-ux/ui5-middleware-fe-mockserver`, `@ui5/cli@4`, `ui5-tooling-transpile`, `ui5-tooling-modules`, oxlint + oxfmt.

**Spec:** `docs/specs/2026-04-20-demo-ewm-mockserver-design.md`

---

## File structure

**Create:**

- `packages/demo-app/webapp/mockdata/v2/metadata.xml`
- `packages/demo-app/webapp/mockdata/v2/WarehouseOrderSet.json`
- `packages/demo-app/webapp/mockdata/v2/WarehouseTaskSet.json`
- `packages/demo-app/webapp/mockdata/v2/handlers/warehouseOrderHandler.ts`
- `packages/demo-app/webapp/mockdata/v2/handlers/warehouseTaskHandler.ts`
- `packages/demo-app/webapp/mockdata/v4/metadata.xml`
- `packages/demo-app/webapp/mockdata/v4/WarehouseOrderSet.json`
- `packages/demo-app/webapp/mockdata/v4/WarehouseTaskSet.json`
- `packages/demo-app/webapp/mockdata/v4/handlers/warehouseOrderHandler.ts`
- `packages/demo-app/webapp/mockdata/v4/handlers/warehouseTaskHandler.ts`
- `packages/demo-app/webapp/view/MessagingOData.view.xml`
- `packages/demo-app/webapp/controller/MessagingOData.controller.ts`
- `packages/demo-app/webapp/view/ODataPromisifier.view.xml`
- `packages/demo-app/webapp/controller/ODataPromisifier.controller.ts`
- `packages/demo-app/webapp/fragment/DispatchedMessagesDialog.fragment.xml`

**Modify:**

- `packages/demo-app/package.json`: add `@sap-ux/ui5-middleware-fe-mockserver` devDependency.
- `packages/demo-app/ui5.yaml`: register the mockserver middleware and services.
- `packages/demo-app/webapp/manifest.json`: two new routes (`messagingOData`, `odataPromisifier`) and targets.
- `packages/demo-app/webapp/view/Overview.view.xml`: two new `GenericTile` entries.
- `packages/demo-app/webapp/i18n/i18n.properties`: new keys for the demo strings.
- `packages/demo-app/tsconfig.json`: extend `include` to cover `webapp/mockdata/**/*.ts` if not already.

**Not modified:**

- `packages/demo-app/webapp/view/Messaging.view.xml` and `controller/Messaging.controller.ts`: sync-API playground stays untouched.
- Anything under `packages/lib/`: this feature is purely additive to the demo app.

---

## Task 0: Preflight verification

Goal: prove `@sap-ux/ui5-middleware-fe-mockserver` works with the project's `@ui5/cli@4` before any other work lands.

**Files:**

- Modify: `packages/demo-app/package.json`

- [ ] **Step 1: Install the mockserver dev dependency**

Run from worktree root:

```bash
npm install --save-dev --workspace=packages/demo-app @sap-ux/ui5-middleware-fe-mockserver
```

Expected: install completes, `packages/demo-app/package.json` `devDependencies` contains `@sap-ux/ui5-middleware-fe-mockserver` (latest 2.x).

- [ ] **Step 2: Sanity-check middleware is loadable**

```bash
node -e "require.resolve('@sap-ux/ui5-middleware-fe-mockserver', { paths: ['packages/demo-app'] }) && console.log('ok')"
```

Expected: prints `ok`. If it fails, fall back to installing `@sap/ux-ui5-fe-mockserver-middleware` and update every later `ui5.yaml` middleware name reference accordingly.

- [ ] **Step 3: Run the baseline check**

```bash
npm run check
```

Expected: all four steps pass (fmt:check, lint, lint:ui5, typecheck).

- [ ] **Step 4: Commit**

```bash
git add packages/demo-app/package.json package-lock.json
git commit -m "chore(demo-app): add fe-mockserver dev dependency"
```

---

## Task 1: Commit the design spec

Goal: get the spec into VCS so later work has a canonical reference.

**Files:**

- Create (already exists on disk): `docs/specs/2026-04-20-demo-ewm-mockserver-design.md`

- [ ] **Step 1: Confirm the spec file has no em-dashes or placeholders**

```bash
grep -nE "—|TBD|TODO|XXX|FIXME" docs/specs/2026-04-20-demo-ewm-mockserver-design.md || echo clean
```

Expected: prints `clean`.

- [ ] **Step 2: Commit**

```bash
git add docs/specs/2026-04-20-demo-ewm-mockserver-design.md
git commit -m "docs(specs): add EWM mockserver + messaging/promisifier demo design"
```

---

## Task 2: V2 metadata + seed data

Goal: stand up the V2 OData endpoint so `/sap/opu/odata/sap/API_WAREHOUSEORDER_2/$metadata` and `GET /WarehouseOrderSet` both respond.

**Files:**

- Create: `packages/demo-app/webapp/mockdata/v2/metadata.xml`
- Create: `packages/demo-app/webapp/mockdata/v2/WarehouseOrderSet.json`
- Create: `packages/demo-app/webapp/mockdata/v2/WarehouseTaskSet.json`
- Modify: `packages/demo-app/ui5.yaml`

- [ ] **Step 1: Write `packages/demo-app/webapp/mockdata/v2/metadata.xml`**

EDMX V2 with entity types `WarehouseOrder` and `WarehouseTask`, an entity container holding `WarehouseOrderSet` and `WarehouseTaskSet`, the `to_WarehouseTask` / `to_WarehouseOrder` associations, and three FunctionImports: `LockWarehouseOrder`, `UnlockWarehouseOrder`, `ConfirmWarehouseTaskProduct`.

```xml
<edmx:Edmx Version="1.0" xmlns:edmx="http://schemas.microsoft.com/ado/2007/06/edmx">
  <edmx:DataServices m:DataServiceVersion="2.0"
    xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata">
    <Schema Namespace="EWM.WarehouseOrder"
      xmlns="http://schemas.microsoft.com/ado/2008/09/edm">
      <EntityType Name="WarehouseOrder">
        <Key>
          <PropertyRef Name="Warehouse"/>
          <PropertyRef Name="WarehouseOrder"/>
        </Key>
        <Property Name="Warehouse" Type="Edm.String" Nullable="false" MaxLength="4"/>
        <Property Name="WarehouseOrder" Type="Edm.String" Nullable="false" MaxLength="10"/>
        <Property Name="WarehouseOrderStatus" Type="Edm.String" MaxLength="4"/>
        <Property Name="WarehouseOrderStatusName" Type="Edm.String" MaxLength="40"/>
        <Property Name="CreationDateTime" Type="Edm.DateTimeOffset"/>
        <Property Name="ExecutingResource" Type="Edm.String" MaxLength="18"/>
        <Property Name="TotalWeight" Type="Edm.Decimal" Precision="13" Scale="3"/>
        <Property Name="WeightUnit" Type="Edm.String" MaxLength="3"/>
        <NavigationProperty Name="to_WarehouseTask"
          Relationship="EWM.WarehouseOrder.Assoc_WO_WT"
          FromRole="From_WarehouseOrder" ToRole="To_WarehouseTask"/>
      </EntityType>
      <EntityType Name="WarehouseTask">
        <Key>
          <PropertyRef Name="Warehouse"/>
          <PropertyRef Name="WarehouseTask"/>
        </Key>
        <Property Name="Warehouse" Type="Edm.String" Nullable="false" MaxLength="4"/>
        <Property Name="WarehouseTask" Type="Edm.String" Nullable="false" MaxLength="12"/>
        <Property Name="WarehouseOrder" Type="Edm.String" MaxLength="10"/>
        <Property Name="WarehouseOrderItem" Type="Edm.String" MaxLength="4"/>
        <Property Name="ActivityType" Type="Edm.String" MaxLength="4"/>
        <Property Name="Product" Type="Edm.String" MaxLength="40"/>
        <Property Name="Quantity" Type="Edm.Decimal" Precision="13" Scale="3"/>
        <Property Name="UnitOfMeasure" Type="Edm.String" MaxLength="3"/>
        <Property Name="SourceStorageBin" Type="Edm.String" MaxLength="18"/>
        <Property Name="DestinationStorageBin" Type="Edm.String" MaxLength="18"/>
        <Property Name="WarehouseTaskStatus" Type="Edm.String" MaxLength="4"/>
        <Property Name="ConfirmationUTCDateTime" Type="Edm.DateTimeOffset"/>
        <Property Name="CreationDateTime" Type="Edm.DateTimeOffset"/>
        <NavigationProperty Name="to_WarehouseOrder"
          Relationship="EWM.WarehouseOrder.Assoc_WO_WT"
          FromRole="To_WarehouseTask" ToRole="From_WarehouseOrder"/>
      </EntityType>
      <Association Name="Assoc_WO_WT">
        <End Role="From_WarehouseOrder" Type="EWM.WarehouseOrder.WarehouseOrder" Multiplicity="1"/>
        <End Role="To_WarehouseTask" Type="EWM.WarehouseOrder.WarehouseTask" Multiplicity="*"/>
      </Association>
      <EntityContainer Name="API_WAREHOUSEORDER_2" m:IsDefaultEntityContainer="true">
        <EntitySet Name="WarehouseOrderSet" EntityType="EWM.WarehouseOrder.WarehouseOrder"/>
        <EntitySet Name="WarehouseTaskSet" EntityType="EWM.WarehouseOrder.WarehouseTask"/>
        <AssociationSet Name="Assoc_WO_WT_Set" Association="EWM.WarehouseOrder.Assoc_WO_WT">
          <End Role="From_WarehouseOrder" EntitySet="WarehouseOrderSet"/>
          <End Role="To_WarehouseTask" EntitySet="WarehouseTaskSet"/>
        </AssociationSet>
        <FunctionImport Name="LockWarehouseOrder"
          ReturnType="EWM.WarehouseOrder.WarehouseOrder" m:HttpMethod="POST">
          <Parameter Name="Warehouse" Type="Edm.String"/>
          <Parameter Name="WarehouseOrder" Type="Edm.String"/>
        </FunctionImport>
        <FunctionImport Name="UnlockWarehouseOrder"
          ReturnType="EWM.WarehouseOrder.WarehouseOrder" m:HttpMethod="POST">
          <Parameter Name="Warehouse" Type="Edm.String"/>
          <Parameter Name="WarehouseOrder" Type="Edm.String"/>
        </FunctionImport>
        <FunctionImport Name="ConfirmWarehouseTaskProduct"
          ReturnType="EWM.WarehouseOrder.WarehouseTask" m:HttpMethod="POST">
          <Parameter Name="Warehouse" Type="Edm.String"/>
          <Parameter Name="WarehouseTask" Type="Edm.String"/>
          <Parameter Name="ActualQuantity" Type="Edm.Decimal" Precision="13" Scale="3"/>
          <Parameter Name="UnitOfMeasure" Type="Edm.String"/>
        </FunctionImport>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>
```

- [ ] **Step 2: Write `packages/demo-app/webapp/mockdata/v2/WarehouseOrderSet.json`**

The fe-mockserver `MockDataEntitySet.read` implementation resolves seed files by `entitySet.name`, so the JSON file must match the EntitySet name (not the EntityType name) for mockdata to load.

```json
[
	{
		"Warehouse": "1710",
		"WarehouseOrder": "1000001",
		"WarehouseOrderStatus": "OPEN",
		"WarehouseOrderStatusName": "Open",
		"CreationDateTime": "/Date(1744915200000)/",
		"ExecutingResource": "RES01",
		"TotalWeight": "10.500",
		"WeightUnit": "KG"
	},
	{
		"Warehouse": "1710",
		"WarehouseOrder": "1000002",
		"WarehouseOrderStatus": "STRT",
		"WarehouseOrderStatusName": "Started",
		"CreationDateTime": "/Date(1744915200000)/",
		"ExecutingResource": "RES01",
		"TotalWeight": "25.000",
		"WeightUnit": "KG"
	},
	{
		"Warehouse": "1710",
		"WarehouseOrder": "1000042",
		"WarehouseOrderStatus": "OPEN",
		"WarehouseOrderStatusName": "Open",
		"CreationDateTime": "/Date(1744915200000)/",
		"ExecutingResource": null,
		"TotalWeight": "5.250",
		"WeightUnit": "KG"
	},
	{
		"Warehouse": "1710",
		"WarehouseOrder": "1000007",
		"WarehouseOrderStatus": "OPEN",
		"WarehouseOrderStatusName": "Open",
		"CreationDateTime": "/Date(1744915200000)/",
		"ExecutingResource": null,
		"TotalWeight": "8.100",
		"WeightUnit": "KG"
	},
	{
		"Warehouse": "1710",
		"WarehouseOrder": "1000091",
		"WarehouseOrderStatus": "LOCK",
		"WarehouseOrderStatusName": "Locked",
		"CreationDateTime": "/Date(1744915200000)/",
		"ExecutingResource": "RES02",
		"TotalWeight": "15.750",
		"WeightUnit": "KG"
	}
]
```

- [ ] **Step 3: Write `packages/demo-app/webapp/mockdata/v2/WarehouseTaskSet.json`**

Twelve tasks: one on 1000001 (PICK), three on 1000002 (PICK/PICK/PUT), two on 1000042 (REPL/PUT), two on 1000007 (PICK/PICK), four on 1000091 (PICK/PICK/PUT/REPL). Use sequential `WarehouseTask` keys `2000001`-`2000012`. Sample row:

```json
{
	"Warehouse": "1710",
	"WarehouseTask": "2000001",
	"WarehouseOrder": "1000001",
	"WarehouseOrderItem": "0010",
	"ActivityType": "PICK",
	"Product": "MAT-001",
	"Quantity": "2.000",
	"UnitOfMeasure": "PC",
	"SourceStorageBin": "01-A-01",
	"DestinationStorageBin": "OUT-01",
	"WarehouseTaskStatus": "OPEN",
	"ConfirmationUTCDateTime": null,
	"CreationDateTime": "/Date(1744915200000)/"
}
```

Repeat the pattern for all 12 rows. Status `OPEN` on every task. Products `MAT-001` through `MAT-012`.

- [ ] **Step 4: Register the V2 service in `ui5.yaml`**

Insert at the top of `server.customMiddleware` (before `ui5-tooling-transpile-middleware`):

```yaml
- name: sap-fe-mockserver
  afterMiddleware: compression
  configuration:
      services:
          - urlPath: /sap/opu/odata/sap/API_WAREHOUSEORDER_2
            metadataPath: ./webapp/mockdata/v2/metadata.xml
            mockdataPath: ./webapp/mockdata/v2
            generateMockData: false
```

Keep the other middleware entries untouched but switch `ui5-tooling-transpile-middleware`'s `afterMiddleware:` to `sap-fe-mockserver` so the chain reads mockserver → transpile → modules → livereload.

- [ ] **Step 5: Smoke-test the endpoint**

Start the dev server in one terminal:

```bash
npm start --workspace=packages/demo-app
```

In another terminal:

```bash
curl -s http://localhost:8080/sap/opu/odata/sap/API_WAREHOUSEORDER_2/\$metadata | head -20
curl -s "http://localhost:8080/sap/opu/odata/sap/API_WAREHOUSEORDER_2/WarehouseOrderSet?\$format=json&\$top=2" | head -40
```

Expected: first prints the EDMX header, second returns a JSON envelope with two WarehouseOrder entries.

Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add packages/demo-app/ui5.yaml packages/demo-app/webapp/mockdata/v2/
git commit -m "feat(demo-app): add V2 EWM mockserver metadata and seed data"
```

---

## Task 3: V4 metadata + seed data

Goal: mount the V4 twin of Task 2.

**Files:**

- Create: `packages/demo-app/webapp/mockdata/v4/metadata.xml`
- Create: `packages/demo-app/webapp/mockdata/v4/WarehouseOrderSet.json`
- Create: `packages/demo-app/webapp/mockdata/v4/WarehouseTaskSet.json`
- Modify: `packages/demo-app/ui5.yaml`

- [ ] **Step 1: Write `packages/demo-app/webapp/mockdata/v4/metadata.xml`**

CSDL V4 with the same conceptual model. Key differences from V2: `edmx` namespace is `http://docs.oasis-open.org/odata/ns/edmx`, entity types don't need the `EWM.WarehouseOrder` prefix in nav property targets (use the schema alias), and actions are bound on entity types instead of top-level function imports.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="com.sap.gateway.srvd_a2x.api_warehouseorder.v0001"
      Alias="SAP__self" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="WarehouseOrder">
        <Key>
          <PropertyRef Name="Warehouse"/>
          <PropertyRef Name="WarehouseOrder"/>
        </Key>
        <Property Name="Warehouse" Type="Edm.String" Nullable="false" MaxLength="4"/>
        <Property Name="WarehouseOrder" Type="Edm.String" Nullable="false" MaxLength="10"/>
        <Property Name="WarehouseOrderStatus" Type="Edm.String" MaxLength="4"/>
        <Property Name="WarehouseOrderStatusName" Type="Edm.String" MaxLength="40"/>
        <Property Name="CreationDateTime" Type="Edm.DateTimeOffset"/>
        <Property Name="ExecutingResource" Type="Edm.String" MaxLength="18"/>
        <Property Name="TotalWeight" Type="Edm.Decimal" Precision="13" Scale="3"/>
        <Property Name="WeightUnit" Type="Edm.String" MaxLength="3"/>
        <NavigationProperty Name="_WarehouseTask" Type="Collection(SAP__self.WarehouseTask)"/>
      </EntityType>
      <EntityType Name="WarehouseTask">
        <Key>
          <PropertyRef Name="Warehouse"/>
          <PropertyRef Name="WarehouseTask"/>
        </Key>
        <Property Name="Warehouse" Type="Edm.String" Nullable="false" MaxLength="4"/>
        <Property Name="WarehouseTask" Type="Edm.String" Nullable="false" MaxLength="12"/>
        <Property Name="WarehouseOrder" Type="Edm.String" MaxLength="10"/>
        <Property Name="WarehouseOrderItem" Type="Edm.String" MaxLength="4"/>
        <Property Name="ActivityType" Type="Edm.String" MaxLength="4"/>
        <Property Name="Product" Type="Edm.String" MaxLength="40"/>
        <Property Name="Quantity" Type="Edm.Decimal" Precision="13" Scale="3"/>
        <Property Name="UnitOfMeasure" Type="Edm.String" MaxLength="3"/>
        <Property Name="SourceStorageBin" Type="Edm.String" MaxLength="18"/>
        <Property Name="DestinationStorageBin" Type="Edm.String" MaxLength="18"/>
        <Property Name="WarehouseTaskStatus" Type="Edm.String" MaxLength="4"/>
        <Property Name="ConfirmationUTCDateTime" Type="Edm.DateTimeOffset"/>
        <Property Name="CreationDateTime" Type="Edm.DateTimeOffset"/>
        <NavigationProperty Name="_WarehouseOrder" Type="SAP__self.WarehouseOrder"/>
      </EntityType>
      <Action Name="LockWarehouseOrder" IsBound="true">
        <Parameter Name="_it" Type="SAP__self.WarehouseOrder"/>
        <ReturnType Type="SAP__self.WarehouseOrder"/>
      </Action>
      <Action Name="UnlockWarehouseOrder" IsBound="true">
        <Parameter Name="_it" Type="SAP__self.WarehouseOrder"/>
        <ReturnType Type="SAP__self.WarehouseOrder"/>
      </Action>
      <Action Name="ConfirmWarehouseTaskProduct" IsBound="true">
        <Parameter Name="_it" Type="SAP__self.WarehouseTask"/>
        <Parameter Name="ActualQuantity" Type="Edm.Decimal" Precision="13" Scale="3"/>
        <Parameter Name="UnitOfMeasure" Type="Edm.String"/>
        <ReturnType Type="SAP__self.WarehouseTask"/>
      </Action>
      <EntityContainer Name="EntityContainer">
        <EntitySet Name="WarehouseOrder" EntityType="SAP__self.WarehouseOrder">
          <NavigationPropertyBinding Path="_WarehouseTask" Target="WarehouseTask"/>
        </EntitySet>
        <EntitySet Name="WarehouseTask" EntityType="SAP__self.WarehouseTask">
          <NavigationPropertyBinding Path="_WarehouseOrder" Target="WarehouseOrder"/>
        </EntitySet>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>
```

- [ ] **Step 2: Write V4 seed JSON**

Use the same seed content as the V2 files, but V4 `DateTimeOffset` is ISO 8601 (e.g. `"2026-04-17T00:00:00Z"`), not `/Date(...)/`. Produce `packages/demo-app/webapp/mockdata/v4/WarehouseOrderSet.json` and `WarehouseTaskSet.json` with identical keys but ISO timestamps.

- [ ] **Step 3: Register V4 service in `ui5.yaml`**

Add a second entry to the `services` array created in Task 2:

```yaml
- urlPath: /sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001
  metadataPath: ./webapp/mockdata/v4/metadata.xml
  mockdataPath: ./webapp/mockdata/v4
  generateMockData: false
```

- [ ] **Step 4: Smoke-test V4**

```bash
npm start --workspace=packages/demo-app
```

Then:

```bash
curl -s http://localhost:8080/sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001/\$metadata | head -10
curl -s "http://localhost:8080/sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001/WarehouseOrder?\$top=2" | head -20
```

Expected: metadata XML header + JSON list with a `value` array. Stop the server.

- [ ] **Step 5: Commit**

```bash
git add packages/demo-app/ui5.yaml packages/demo-app/webapp/mockdata/v4/
git commit -m "feat(demo-app): add V4 EWM mockserver metadata and seed data"
```

---

## Task 4: Route, Overview tiles, and placeholder views

Goal: the two new routes navigate to renderable placeholder views so we can verify wiring before writing real controller logic.

**Files:**

- Modify: `packages/demo-app/webapp/manifest.json`
- Modify: `packages/demo-app/webapp/view/Overview.view.xml`
- Modify: `packages/demo-app/webapp/i18n/i18n.properties`
- Create: `packages/demo-app/webapp/view/MessagingOData.view.xml`
- Create: `packages/demo-app/webapp/controller/MessagingOData.controller.ts`
- Create: `packages/demo-app/webapp/view/ODataPromisifier.view.xml`
- Create: `packages/demo-app/webapp/controller/ODataPromisifier.controller.ts`

- [ ] **Step 1: Add i18n keys**

Append to `packages/demo-app/webapp/i18n/i18n.properties`:

```properties
messagingODataTileTitle=Messaging + OData
messagingODataTileDesc=MessageHandler.attachToModel against V2 and V4 EWM services
odataPromisifierTileTitle=OData Promisifier
odataPromisifierTileDesc=ODataV2ModelPromisifier exercised end-to-end
messagingODataPageTitle=MessageHandler + OData Demo
odataPromisifierPageTitle=ODataV2ModelPromisifier Demo
```

- [ ] **Step 2: Register routes + targets in `manifest.json`**

Add to `sap.ui5.routing.routes` (after `focus`):

```json
{ "name": "messagingOData", "pattern": "messaging-odata", "target": "messagingOData" },
{ "name": "odataPromisifier", "pattern": "odata-promisifier", "target": "odataPromisifier" }
```

Add to `sap.ui5.routing.targets`:

```json
"messagingOData": { "viewName": "MessagingOData", "viewLevel": 2 },
"odataPromisifier": { "viewName": "ODataPromisifier", "viewLevel": 2 }
```

- [ ] **Step 3: Write the placeholder `MessagingOData.view.xml`**

```xml
<mvc:View controllerName="demo.util.app.controller.MessagingOData"
	xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m">
	<Page title="{i18n>messagingODataPageTitle}" showNavButton="true" navButtonPress=".onNavBack">
		<content>
			<MessageStrip text="Placeholder. Scenarios land in later tasks." class="sapUiSmallMargin"/>
		</content>
	</Page>
</mvc:View>
```

- [ ] **Step 4: Write the placeholder `MessagingOData.controller.ts`**

```ts
import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class MessagingOData extends BaseController {
	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
```

- [ ] **Step 5: Write the placeholder `ODataPromisifier.view.xml` and controller**

Mirror the same scaffold under the appropriate names. The view's title key is `odataPromisifierPageTitle`.

- [ ] **Step 6: Add Overview tiles**

Insert two `GenericTile` entries into the existing tile grid in `Overview.view.xml`, using:

```xml
<GenericTile header="{i18n>messagingODataTileTitle}" subheader="{i18n>messagingODataTileDesc}"
	press=".onNavTo" class="sapUiTinyMargin">
	<customData><core:CustomData key="route" value="messagingOData"/></customData>
</GenericTile>
<GenericTile header="{i18n>odataPromisifierTileTitle}" subheader="{i18n>odataPromisifierTileDesc}"
	press=".onNavTo" class="sapUiTinyMargin">
	<customData><core:CustomData key="route" value="odataPromisifier"/></customData>
</GenericTile>
```

Match the existing tile placement/style convention in `Overview.view.xml`.

- [ ] **Step 7: Run the checks and smoke-test navigation**

```bash
npm run check
```

Then start the dev server and click both new tiles; verify each navigates to its placeholder page and the nav-back returns to Overview.

- [ ] **Step 8: Commit**

```bash
git add packages/demo-app/webapp/manifest.json packages/demo-app/webapp/view/Overview.view.xml packages/demo-app/webapp/view/MessagingOData.view.xml packages/demo-app/webapp/view/ODataPromisifier.view.xml packages/demo-app/webapp/controller/MessagingOData.controller.ts packages/demo-app/webapp/controller/ODataPromisifier.controller.ts packages/demo-app/webapp/i18n/i18n.properties
git commit -m "feat(demo-app): route + tile wiring for messaging-odata and promisifier demos"
```

---

## Task 5: MessagingOData base panels and happy-path attachToModel

Goal: V2 and V4 panels render side by side, each with a bound table, a happy-read button, and an always-visible `MessagePopover`. The baseline `attachToModel` wiring is active and `MessageHandler.show*` flows through the messages model.

**Files:**

- Modify: `packages/demo-app/webapp/view/MessagingOData.view.xml`
- Modify: `packages/demo-app/webapp/controller/MessagingOData.controller.ts`
- Modify: `packages/demo-app/webapp/i18n/i18n.properties`

- [ ] **Step 1: Add scenario i18n keys**

Append:

```properties
msgODataV2Header=V2 · API_WAREHOUSEORDER_2
msgODataV4Header=V4 · api_warehouseorder (srvd_a2x)
msgODataHappyRead=Happy read
msgODataHappyReadDesc=GET WarehouseOrder(1710, 1000001). Success toast on resolve.
msgODataMessagesToggle=Messages
msgODataColWarehouseOrder=Warehouse Order
msgODataColStatus=Status
msgODataColCreated=Created
```

- [ ] **Step 2: Rewrite `MessagingOData.view.xml` with the two-column layout**

```xml
<mvc:View controllerName="demo.util.app.controller.MessagingOData"
	xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m" xmlns:core="sap.ui.core">
	<Page title="{i18n>messagingODataPageTitle}" showNavButton="true" navButtonPress=".onNavBack">
		<content>
			<FlexBox renderType="Div" wrap="Wrap" class="sapUiSmallMargin">
				<Panel headerText="{i18n>msgODataV2Header}" width="48%" class="sapUiTinyMarginEnd">
					<VBox class="sapUiSmallMargin">
						<Table id="v2Table" items="{v2>/WarehouseOrderSet}" growing="true" growingThreshold="5">
							<columns>
								<Column><Text text="{i18n>msgODataColWarehouseOrder}"/></Column>
								<Column><Text text="{i18n>msgODataColStatus}"/></Column>
								<Column><Text text="{i18n>msgODataColCreated}"/></Column>
							</columns>
							<ColumnListItem>
								<cells>
									<Text text="{v2>WarehouseOrder}"/>
									<Text text="{v2>WarehouseOrderStatusName}"/>
									<Text text="{path: 'v2>CreationDateTime', type: 'sap.ui.model.odata.type.DateTimeOffset'}"/>
								</cells>
							</ColumnListItem>
						</Table>
						<HBox class="sapUiSmallMarginTop">
							<Button text="{i18n>msgODataHappyRead}" press=".onV2HappyRead"/>
						</HBox>
						<Text text="{i18n>msgODataHappyReadDesc}" class="sapUiTinyMarginTop"/>
						<Button text="{i18n>msgODataMessagesToggle}" press=".onOpenV2Popover" class="sapUiSmallMarginTop"/>
					</VBox>
				</Panel>
				<Panel headerText="{i18n>msgODataV4Header}" width="48%">
					<VBox class="sapUiSmallMargin">
						<Table id="v4Table" items="{v4>/WarehouseOrder}" growing="true" growingThreshold="5">
							<columns>
								<Column><Text text="{i18n>msgODataColWarehouseOrder}"/></Column>
								<Column><Text text="{i18n>msgODataColStatus}"/></Column>
								<Column><Text text="{i18n>msgODataColCreated}"/></Column>
							</columns>
							<ColumnListItem>
								<cells>
									<Text text="{v4>WarehouseOrder}"/>
									<Text text="{v4>WarehouseOrderStatusName}"/>
									<Text text="{path: 'v4>CreationDateTime', type: 'sap.ui.model.odata.type.DateTimeOffset'}"/>
								</cells>
							</ColumnListItem>
						</Table>
						<HBox class="sapUiSmallMarginTop">
							<Button text="{i18n>msgODataHappyRead}" press=".onV4HappyRead"/>
						</HBox>
						<Text text="{i18n>msgODataHappyReadDesc}" class="sapUiTinyMarginTop"/>
						<Button text="{i18n>msgODataMessagesToggle}" press=".onOpenV4Popover" class="sapUiSmallMarginTop"/>
					</VBox>
				</Panel>
			</FlexBox>
		</content>
	</Page>
</mvc:View>
```

- [ ] **Step 3: Write the controller with V2/V4 model setup + attachToModel**

Replace the placeholder controller body:

```ts
import MessagePopover from "sap/m/MessagePopover";
import MessagePopoverItem from "sap/m/MessagePopoverItem";
import V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import V4ODataModel from "sap/ui/model/odata/v4/ODataModel";
import BaseController from "./BaseController";

const V2_SERVICE_URL = "/sap/opu/odata/sap/API_WAREHOUSEORDER_2/";
const V4_SERVICE_URL =
	"/sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001/";

/**
 * @namespace demo.util.app.controller
 */
export default class MessagingOData extends BaseController {
	private _v2Popover?: MessagePopover;
	private _v4Popover?: MessagePopover;

	public onInit(): void {
		const v2 = new V2ODataModel({ serviceUrl: V2_SERVICE_URL, useBatch: true });
		const v4 = new V4ODataModel({
			serviceUrl: V4_SERVICE_URL,
			synchronizationMode: "None",
			operationMode: "Server",
		});
		this.getView()!.setModel(v2, "v2");
		this.getView()!.setModel(v4, "v4");

		const handler = this.getOwnerComponent().getMessageHandler();
		handler.attachToModel(v2);
		handler.attachToModel(v4);
	}

	public async onV2HappyRead(): Promise<void> {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
		try {
			await new Promise<void>((resolve, reject) => {
				v2.read("/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')", {
					success: () => resolve(),
					error: (err: unknown) => reject(err),
				});
			});
			this.getOwnerComponent()
				.getMessageHandler()
				.showSuccess("WarehouseOrder 1000001 loaded");
		} catch (err) {
			this.getOwnerComponent()
				.getMessageHandler()
				.showError("Read failed", { error: err as Error });
		}
	}

	public async onV4HappyRead(): Promise<void> {
		const v4 = this.getView()!.getModel("v4") as V4ODataModel;
		try {
			await v4
				.bindContext("/WarehouseOrder(Warehouse='1710',WarehouseOrder='1000001')")
				.requestObject();
			this.getOwnerComponent()
				.getMessageHandler()
				.showSuccess("WarehouseOrder 1000001 loaded (V4)");
		} catch (err) {
			this.getOwnerComponent()
				.getMessageHandler()
				.showError("Read failed", { error: err as Error });
		}
	}

	public onOpenV2Popover(event: sap.ui.base.Event): void {
		this._openPopover(event, "_v2Popover");
	}

	public onOpenV4Popover(event: sap.ui.base.Event): void {
		this._openPopover(event, "_v4Popover");
	}

	private _openPopover(event: sap.ui.base.Event, key: "_v2Popover" | "_v4Popover"): void {
		if (!this[key]) {
			this[key] = new MessagePopover({
				items: {
					path: "messages>/",
					template: new MessagePopoverItem({
						type: "{messages>type}",
						title: "{messages>message}",
						subtitle: "{messages>additionalText}",
					}),
				},
			});
			this.getView()!.addDependent(this[key]!);
		}
		this[key]!.toggle(event.getSource() as sap.m.Button);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
```

Note: use the `sap.ui.base.Event` type import UI5 exposes; prefer `import Event from "sap/ui/base/Event"` if the lint config prefers type-only imports. Adjust event typing and casts to match the project's existing `Messaging.controller.ts` conventions.

- [ ] **Step 4: Run checks**

```bash
npm run check
```

Fix any lint/type issues.

- [ ] **Step 5: Smoke test**

Start the dev server, navigate to Messaging + OData tile. Verify: both tables populate on initial bind, "Happy read" on each column shows a success toast, and the MessagePopover opens (empty messages list is fine).

- [ ] **Step 6: Commit**

```bash
git add packages/demo-app/webapp/view/MessagingOData.view.xml packages/demo-app/webapp/controller/MessagingOData.controller.ts packages/demo-app/webapp/i18n/i18n.properties
git commit -m "feat(demo-app): MessagingOData happy-path wiring against V2/V4 mock"
```

---

## Task 6: Error scenarios (404, batch validation, Layer C synthesis)

Goal: three error scenarios per column, each triggered by a button and surfaced via `attachToModel`.

**Files:**

- Modify: `packages/demo-app/webapp/view/MessagingOData.view.xml`
- Modify: `packages/demo-app/webapp/controller/MessagingOData.controller.ts`
- Create: `packages/demo-app/webapp/mockdata/v2/handlers/warehouseOrderHandler.ts`
- Create: `packages/demo-app/webapp/mockdata/v2/handlers/warehouseTaskHandler.ts`
- Create: `packages/demo-app/webapp/mockdata/v4/handlers/warehouseOrderHandler.ts`
- Create: `packages/demo-app/webapp/mockdata/v4/handlers/warehouseTaskHandler.ts`
- Modify: `packages/demo-app/ui5.yaml` (point each service at its handlers)

- [ ] **Step 1: Create the V2 `warehouseOrderHandler.ts`**

```ts
// fe-mockserver hook. Exported default is a handler descriptor.
export default {
	async executeAction(
		actionDefinition: { name: string; parameters: Record<string, unknown> },
		context: { log(m: string): void },
	) {
		// Function import implementations land in Task 10; stub for now.
		context.log(`Unhandled action: ${actionDefinition.name}`);
		return undefined;
	},
	async onBeforeAction(context: {
		request: { url: string };
	}): Promise<{ body?: unknown; statusCode?: number } | undefined> {
		const { url } = context.request;
		// Layer C: 200 with embedded error envelope.
		if (/WarehouseOrder\(Warehouse='1710',WarehouseOrder='1000042'\)/.test(url)) {
			return {
				statusCode: 200,
				body: {
					d: {
						__metadata: {
							type: "EWM.WarehouseOrder.WarehouseOrder",
							uri: `/sap/opu/odata/sap/API_WAREHOUSEORDER_2/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000042')`,
						},
						Warehouse: "1710",
						WarehouseOrder: "1000042",
						WarehouseOrderStatus: "OPEN",
						WarehouseOrderStatusName: "Open",
						CreationDateTime: "/Date(1744915200000)/",
						ExecutingResource: null,
						TotalWeight: "5.250",
						WeightUnit: "KG",
						_customError: {
							severity: "error",
							code: "DEMO/LAYERC/001",
							text: "Order 1000042 is flagged by the custom rule",
						},
					},
				},
			};
		}
		// 404 envelope for the nonexistent key.
		if (/WarehouseOrder\(Warehouse='1710',WarehouseOrder='1000999'\)/.test(url)) {
			return {
				statusCode: 404,
				body: {
					error: {
						code: "EWM/404/001",
						message: { lang: "en", value: "Warehouse order 1000999 not found" },
						innererror: {},
					},
				},
			};
		}
		return undefined;
	},
};
```

Verify the exact handler descriptor shape against the version of `@sap-ux/ui5-middleware-fe-mockserver` installed. The fe-mockserver README at `https://github.com/SAP/open-ux-odata/tree/main/packages/fe-mockserver-server` is authoritative. If a property name differs (e.g. `onBefore` vs `onBeforeRequest`), rename consistently and keep the rest of the structure.

- [ ] **Step 2: Create the V2 `warehouseTaskHandler.ts`**

```ts
import path from "node:path";
import fs from "node:fs/promises";

async function loadOrders(): Promise<Array<Record<string, unknown>>> {
	const p = path.resolve(
		process.cwd(),
		"packages/demo-app/webapp/mockdata/v2/WarehouseOrderSet.json",
	);
	return JSON.parse(await fs.readFile(p, "utf8"));
}

export default {
	async onBeforeUpdate(context: {
		request: { url: string };
		data: Record<string, unknown>;
		key: Record<string, unknown>;
	}): Promise<
		{ statusCode?: number; body?: unknown; headers?: Record<string, string> } | undefined
	> {
		const updatingToConfirmed = context.data.WarehouseTaskStatus === "CONF";
		if (!updatingToConfirmed) return undefined;
		const orders = await loadOrders();
		const parentWh = String(context.data.WarehouseOrder ?? "");
		const warehouse = String(context.key.Warehouse ?? "");
		const parent = orders.find(
			(o) => o.Warehouse === warehouse && o.WarehouseOrder === parentWh,
		);
		if (parent?.WarehouseOrderStatus === "LOCK") {
			return {
				statusCode: 400,
				body: {
					error: {
						code: "EWM/LOCK/001",
						message: {
							lang: "en",
							value: `Cannot confirm tasks of locked order ${parentWh}`,
						},
						innererror: {
							errordetails: [
								{
									code: "EWM/LOCK/002",
									message: "Unlock the order before confirmation",
									severity: "error",
								},
								{
									code: "EWM/LOCK/003",
									message: "Related picks on the same bin are blocked",
									severity: "warning",
								},
							],
						},
					},
				},
			};
		}
		return undefined;
	},
};
```

- [ ] **Step 3: Create V4 handler twins**

In `webapp/mockdata/v4/handlers/`:

- `warehouseOrderHandler.ts`: same structure, but the Layer C body omits the `d` envelope since V4 returns the entity object directly. Response for the 1000042 GET is:

```ts
return {
	statusCode: 200,
	body: {
		"@odata.context": "$metadata#WarehouseOrder/$entity",
		Warehouse: "1710",
		WarehouseOrder: "1000042",
		WarehouseOrderStatus: "OPEN",
		WarehouseOrderStatusName: "Open",
		CreationDateTime: "2026-04-17T00:00:00Z",
		ExecutingResource: null,
		TotalWeight: "5.250",
		WeightUnit: "KG",
		_customError: { severity: "error", code: "DEMO/LAYERC/001", text: "..." },
	},
};
```

404 body for V4:

```ts
return {
	statusCode: 404,
	body: {
		error: {
			code: "EWM/404/001",
			message: "Warehouse order 1000999 not found",
			"@Common.numericSeverity": 4,
		},
	},
};
```

- `warehouseTaskHandler.ts`: batch validation rejection. V4 batch body and `@SAP__messages` shape:

```ts
return {
	statusCode: 400,
	body: {
		error: {
			code: "EWM/LOCK/001",
			message: "Cannot confirm tasks of locked order",
			details: [
				{
					code: "EWM/LOCK/002",
					message: "Unlock the order before confirmation",
					"@Common.numericSeverity": 4,
				},
				{
					code: "EWM/LOCK/003",
					message: "Related picks on the same bin are blocked",
					"@Common.numericSeverity": 3,
				},
			],
		},
	},
};
```

- [ ] **Step 4: Wire handlers in `ui5.yaml`**

Extend each `services` entry with an `entities` array pointing at the handlers:

```yaml
services:
    - urlPath: /sap/opu/odata/sap/API_WAREHOUSEORDER_2
      metadataPath: ./webapp/mockdata/v2/metadata.xml
      mockdataPath: ./webapp/mockdata/v2
      generateMockData: false
      entities:
          - name: WarehouseOrder
            handler: ./webapp/mockdata/v2/handlers/warehouseOrderHandler.ts
          - name: WarehouseTask
            handler: ./webapp/mockdata/v2/handlers/warehouseTaskHandler.ts
    - urlPath: /sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001
      metadataPath: ./webapp/mockdata/v4/metadata.xml
      mockdataPath: ./webapp/mockdata/v4
      generateMockData: false
      entities:
          - name: WarehouseOrder
            handler: ./webapp/mockdata/v4/handlers/warehouseOrderHandler.ts
          - name: WarehouseTask
            handler: ./webapp/mockdata/v4/handlers/warehouseTaskHandler.ts
```

Verify the exact config key (`entities[].handler` vs `entitySets[].handler`) against the installed version's README; fe-mockserver has had minor churn on these keys.

- [ ] **Step 5: Ensure handler TypeScript is picked up by typecheck**

Open `packages/demo-app/tsconfig.json`. If `include` doesn't already cover `webapp/**/*.ts`, extend it:

```json
"include": ["webapp/**/*.ts"]
```

If `exclude` lists mockdata, remove that entry.

- [ ] **Step 6: Add scenario buttons to the view**

Inside each column's `VBox`, after the Happy Read row, append:

```xml
<HBox class="sapUiSmallMarginTop">
	<Button text="{i18n>msgODataNotFound}" type="Reject" press=".onV2NotFound" class="sapUiTinyMarginEnd"/>
	<Button text="{i18n>msgODataBatchErrors}" type="Attention" press=".onV2BatchErrors" class="sapUiTinyMarginEnd"/>
	<Button text="{i18n>msgODataLayerC}" type="Transparent" press=".onV2LayerC"/>
</HBox>
```

Repeat for V4 with `onV4*` handler names.

Append i18n keys:

```properties
msgODataNotFound=404 + envelope
msgODataBatchErrors=Batch validation errors
msgODataLayerC=Layer C synthesis
```

- [ ] **Step 7: Implement the scenario handlers on the controller**

Add to `MessagingOData.controller.ts`:

```ts
public async onV2NotFound(): Promise<void> {
	const v2 = this.getView()!.getModel("v2") as V2ODataModel;
	v2.read("/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000999')", {
		success: () => { /* attachToModel handles error-as-message for non-2xx */ },
		error: () => { /* no-op: messages land in MessageModel via attachToModel */ },
	});
}

public async onV2BatchErrors(): Promise<void> {
	const v2 = this.getView()!.getModel("v2") as V2ODataModel;
	const path = "/WarehouseTaskSet(Warehouse='1710',WarehouseTask='2000010')";
	v2.update(path, { WarehouseOrder: "1000091", WarehouseTaskStatus: "CONF" }, {
		error: () => undefined,
	});
}

public async onV2LayerC(): Promise<void> {
	const v2 = this.getView()!.getModel("v2") as V2ODataModel;
	v2.attachEventOnce("requestCompleted", (event) => {
		const responseData = (event.getParameter("response") as { responseText?: string } | undefined)?.responseText;
		if (!responseData) return;
		try {
			const parsed = JSON.parse(responseData) as { d?: { _customError?: { severity: string; code: string; text: string } } };
			const customError = parsed.d?._customError;
			if (!customError) return;
			this.getOwnerComponent().getMessageHandler().addMessage({
				type: customError.severity === "error" ? "Error" : "Warning",
				messageKey: customError.text,
				group: customError.code,
			});
		} catch {
			/* not JSON */
		}
	});
	v2.read("/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000042')", {});
}
```

V4 variants use `bindContext(...).requestObject()` wrapped in try/catch; for the Layer C path they inspect the returned object for `_customError` after resolution.

- [ ] **Step 8: Run checks + smoke test**

```bash
npm run check
```

Dev server: click each of the three new buttons per column, verify messages accumulate in the MessagePopover.

- [ ] **Step 9: Commit**

```bash
git add packages/demo-app/webapp/ packages/demo-app/ui5.yaml packages/demo-app/tsconfig.json
git commit -m "feat(demo-app): 404, batch validation, and Layer C messaging scenarios"
```

---

## Task 7: Custom parser scenario (V2 only)

Goal: install an `ODataMessageParser` subclass on a second V2 model that reads messages from a non-standard `x-demo-messages` header on `/WarehouseOrder(...=1000007)`.

**Files:**

- Modify: `packages/demo-app/webapp/controller/MessagingOData.controller.ts`
- Modify: `packages/demo-app/webapp/view/MessagingOData.view.xml`
- Modify: `packages/demo-app/webapp/mockdata/v2/handlers/warehouseOrderHandler.ts`
- Modify: `packages/demo-app/webapp/i18n/i18n.properties`

- [ ] **Step 1: Extend the V2 handler to emit the custom header**

In `onBeforeAction`, add before the existing branches:

```ts
if (/WarehouseOrder\(Warehouse='1710',WarehouseOrder='1000007'\)/.test(url)) {
	return {
		statusCode: 200,
		headers: {
			"x-demo-messages": JSON.stringify([
				{
					severity: "warning",
					code: "DEMO/CUSTOM/001",
					text: "Demo: parsed by a custom parser",
				},
			]),
		},
		body: {
			d: {
				__metadata: { type: "EWM.WarehouseOrder.WarehouseOrder", uri: "..." },
				Warehouse: "1710",
				WarehouseOrder: "1000007",
				WarehouseOrderStatus: "OPEN",
				WarehouseOrderStatusName: "Open",
				CreationDateTime: "/Date(1744915200000)/",
				ExecutingResource: null,
				TotalWeight: "8.100",
				WeightUnit: "KG",
			},
		},
	};
}
```

- [ ] **Step 2: Implement the custom parser inside the controller**

Add to `MessagingOData.controller.ts`:

```ts
import ODataMessageParser from "sap/ui/model/odata/ODataMessageParser";
import Message from "sap/ui/core/message/Message";
import MessageType from "sap/ui/core/message/MessageType";

class DemoMessageParser extends ODataMessageParser {
	public parse(
		response: { headers?: Record<string, string> },
		request: unknown,
		mProcessedMessages: unknown,
		mRequests: unknown,
	): void {
		super.parse(response, request, mProcessedMessages, mRequests);
		const header = response.headers?.["x-demo-messages"];
		if (!header) return;
		const entries = JSON.parse(header) as Array<{
			severity: string;
			code: string;
			text: string;
		}>;
		const messages = entries.map(
			(e) =>
				new Message({
					type: e.severity === "error" ? MessageType.Error : MessageType.Warning,
					message: e.text,
					code: e.code,
					processor: this.getProcessor(),
				}),
		);
		// Delegate to base processor to register messages.
		(
			this as unknown as {
				_propagateMessages(msgs: Message[], processed: unknown, requests: unknown): void;
			}
		)._propagateMessages(messages, mProcessedMessages, mRequests);
	}
}
```

Verify the V2 parser's method names (`parse`, `_propagateMessages`) against `packages/lib/node_modules/@openui5/types/types/api.d.ts` (or the published UI5 API ref for 1.127). If the internal method differs, follow the same shape but use whatever the V2 parser exposes.

- [ ] **Step 3: Install the parser on the V2 model in `onInit`**

After the existing `handler.attachToModel(v2)`:

```ts
v2.setMessageParser(new DemoMessageParser());
```

- [ ] **Step 4: Add the scenario button + handler**

View: a new button next to the existing scenarios in the V2 column:

```xml
<Button text="{i18n>msgODataCustomParser}" press=".onV2CustomParser"/>
```

Controller:

```ts
public onV2CustomParser(): void {
	const v2 = this.getView()!.getModel("v2") as V2ODataModel;
	v2.read("/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000007')", {});
}
```

V4 column gets a disabled stub button with tooltip:

```xml
<Button text="{i18n>msgODataCustomParser}" enabled="false"
	tooltip="{i18n>msgODataCustomParserV4Notice}"/>
```

i18n:

```properties
msgODataCustomParser=Custom parser (Layer A)
msgODataCustomParserV4Notice=V4 message pipeline differs and does not use ODataMessageParser
```

- [ ] **Step 5: Run checks and smoke test**

Navigate to the demo, click V2 Custom parser, verify a warning message `DEMO/CUSTOM/001` appears in the MessagePopover.

- [ ] **Step 6: Commit**

```bash
git add packages/demo-app/webapp/
git commit -m "feat(demo-app): V2 custom ODataMessageParser scenario"
```

---

## Task 8: Dispatcher to DialogManager fragment

Goal: a second V2 model registered with a custom `dispatcher` that routes dispatched messages into a `DialogManager.open()`-managed dialog fragment.

**Files:**

- Create: `packages/demo-app/webapp/fragment/DispatchedMessagesDialog.fragment.xml`
- Modify: `packages/demo-app/webapp/controller/MessagingOData.controller.ts`
- Modify: `packages/demo-app/webapp/view/MessagingOData.view.xml`
- Modify: `packages/demo-app/webapp/i18n/i18n.properties`

- [ ] **Step 1: Write the dialog fragment**

Place fragment at `packages/demo-app/webapp/view/dialogs/DispatchedMessagesDialog.fragment.xml`:

```xml
<core:FragmentDefinition xmlns:core="sap.ui.core" xmlns="sap.m">
	<Dialog title="{i18n>dispatchedDialogTitle}" contentWidth="480px" contentHeight="320px">
		<content>
			<List items="{dispatched>/messages}" noDataText="{i18n>dispatchedDialogEmpty}">
				<StandardListItem
					title="{dispatched>message}"
					description="{dispatched>code}"
					info="{dispatched>severity}"
					infoState="{= ${dispatched>severity} === 'Error' ? 'Error' : 'Warning' }"/>
			</List>
		</content>
		<beginButton>
			<Button text="{i18n>dispatchedDialogClose}" press=".onCloseDispatched"/>
		</beginButton>
	</Dialog>
</core:FragmentDefinition>
```

- [ ] **Step 2: Add i18n keys**

```properties
dispatchedDialogTitle=Dispatched messages
dispatchedDialogEmpty=No dispatched messages yet
dispatchedDialogClose=Close
msgODataDispatcher=Dispatcher → DialogManager
```

- [ ] **Step 3: Extend the controller with a dispatcher-enabled model**

Add to `MessagingOData.controller.ts`:

```ts
import JSONModel from "sap/ui/model/json/JSONModel";
import type Message from "sap/ui/core/message/Message";
import type View from "sap/ui/core/mvc/View";

// in the class:
private _dispatchedModel = new JSONModel({ messages: [] });
private _dispatchedDialogOpen = false;

public onInit(): void {
	// ...existing setup...
	const v2Dispatch = new V2ODataModel({ serviceUrl: V2_SERVICE_URL, useBatch: true });
	this.getView()!.setModel(v2Dispatch, "v2dispatch");
	handler.attachToModel(v2Dispatch, {
		dispatcher: (messages: Message[]) => {
			this._dispatchToDialog(messages);
		},
	});
}

private _dispatchToDialog(messages: Message[]): void {
	const current = this._dispatchedModel.getProperty("/messages") as unknown[];
	const entries = messages.map((m) => ({
		message: m.getMessage(),
		code: m.getCode(),
		severity: m.getType(),
	}));
	this._dispatchedModel.setProperty("/messages", [...current, ...entries]);
	if (!this._dispatchedDialogOpen) {
		this._dispatchedDialogOpen = true;
		this.getOwnerComponent().getDialogManager().open({
			id: "dispatchedMessages",
			rootView: this.getView() as View,
			data: this._dispatchedModel,
			configuration: {
				fragmentName: "DispatchedMessagesDialog",
				controllerName: "DispatchedMessagesDialogController",
				cacheMode: "destroy",
			},
		}).on("CLOSE", () => {
			this._dispatchedDialogOpen = false;
			this._dispatchedModel.setProperty("/messages", []);
		});
	}
}

public onV2Dispatcher(): void {
	const v2d = this.getView()!.getModel("v2dispatch") as V2ODataModel;
	v2d.update(
		"/WarehouseTaskSet(Warehouse='1710',WarehouseTask='2000010')",
		{ WarehouseOrder: "1000091", WarehouseTaskStatus: "CONF" },
		{ error: () => undefined },
	);
}
```

**Reality check from implementation:** The plan's original `open({ name, controller, models, afterClose })` shape was incorrect. The actual `DialogManager.open()` signature is:

- `id: string`: unique dialog identifier
- `rootView: View`: the caller's view (used for lifecycle scoping)
- `data?: object`: passed to the dialog controller's `onData()` hook
- `configuration: { fragmentName, controllerName, cacheMode?, ... }`: fragment and controller names; no direct `models` or `afterClose` parameters

The close handler is observed via `.on("CLOSE", handler)` on the provider returned from `.open()`, not via an `afterClose` callback option. The dispatcher must instantiate a separate controller class extending `AbstractDialogController` (here: `DispatchedMessagesDialogController`) because `DialogManager` requires each fragment to have its own controller for event resolution. That controller's `onData` hook binds the passed data model to the dialog under the expected alias (`dispatched`). See authoritative source: `packages/lib/src/dialog/types.ts` for `DialogOpenProperties` and `packages/demo-app/webapp/controller/dialogs/DispatchedMessagesDialogController.controller.ts` for the dialog controller pattern.

V4 dispatcher scenario: analogous `V4ODataModel` + bound action invocation that fails. If the V4 mock can't reproduce the error path easily, leave the V4 dispatcher button disabled with an explainer tooltip and document that the V4 dispatcher semantics are identical.

- [ ] **Step 4: Add buttons to the view**

Each column gets one more button:

```xml
<Button text="{i18n>msgODataDispatcher}" press=".onV2Dispatcher"/>
```

- [ ] **Step 5: Run checks + smoke test**

Click the dispatcher button, verify the dialog opens with two list entries (the LOCK rejection details). Close it, click again, verify the dialog reopens with four entries. Verify the always-visible `MessagePopover` is NOT populated by this scenario (the dispatcher replaces default routing).

- [ ] **Step 6: Commit**

```bash
git add packages/demo-app/webapp/view/dialogs/DispatchedMessagesDialog.fragment.xml packages/demo-app/webapp/controller/dialogs/DispatchedMessagesDialogController.controller.ts packages/demo-app/webapp/controller/MessagingOData.controller.ts packages/demo-app/webapp/view/MessagingOData.view.xml packages/demo-app/webapp/i18n/i18n.properties
git commit -m "feat(demo-app): dispatcher routes to DialogManager fragment"
```

---

## Task 9: ControlMessageProcessor client-validation scenario

Goal: an input in each column whose binding type rejects out-of-range values, with `ControlMessageProcessor` registered so client-side validation errors flow into the same messages model.

**Files:**

- Modify: `packages/demo-app/webapp/view/MessagingOData.view.xml`
- Modify: `packages/demo-app/webapp/controller/MessagingOData.controller.ts`
- Modify: `packages/demo-app/webapp/i18n/i18n.properties`

- [ ] **Step 1: Register `ControlMessageProcessor` in `onInit`**

```ts
import ControlMessageProcessor from "sap/ui/core/message/ControlMessageProcessor";
import Messaging from "sap/ui/core/Messaging";
// ...
public onInit(): void {
	// ...existing setup...
	Messaging.registerMessageProcessor(new ControlMessageProcessor());
	Messaging.registerObject(this.getView()!, true);
}
```

- [ ] **Step 2: Add the validated input to each column**

```xml
<Panel headerText="{i18n>msgODataClientValidationHeader}" class="sapUiSmallMarginTop">
	<VBox class="sapUiSmallMargin">
		<Label text="{i18n>msgODataClientValidationLabel}"/>
		<Input value="{path: 'validation>/quantity',
			type: 'sap.ui.model.type.Integer',
			constraints: { minimum: 1, maximum: 99 }}"/>
	</VBox>
</Panel>
```

Mirror the same panel in the V4 column (it's client-side; identical wiring).

- [ ] **Step 3: Set up the `validation` JSONModel**

In `onInit`:

```ts
this.getView()!.setModel(new JSONModel({ quantity: 10 }), "validation");
```

- [ ] **Step 4: Add i18n keys**

```properties
msgODataClientValidationHeader=Client-side validation (ControlMessageProcessor)
msgODataClientValidationLabel=Quantity (1-99)
```

- [ ] **Step 5: Run checks + smoke test**

In the dev server, enter `abc` or `100` in the input, blur it, verify a validation error appears in the MessagePopover.

- [ ] **Step 6: Commit**

```bash
git add packages/demo-app/webapp/view/MessagingOData.view.xml packages/demo-app/webapp/controller/MessagingOData.controller.ts packages/demo-app/webapp/i18n/i18n.properties
git commit -m "feat(demo-app): ControlMessageProcessor client-validation scenario"
```

---

## Task 10: Function imports in V2 and V4 handlers

Goal: `LockWarehouseOrder`, `UnlockWarehouseOrder`, `ConfirmWarehouseTaskProduct` are callable and produce correct state mutations in both V2 and V4 mockdata.

**Reality check from Task 6:** the handler API and file locations differ from this plan's original sketch. Confirmed during Task 6:

- Handlers are `.js` (CJS) auto-discovered by entity-set-named files in `packages/demo-app/webapp/mockdata/{v2,v4}/`. The existing files are `WarehouseOrderSet.js` / `WarehouseTaskSet.js` for V2, `WarehouseOrder.js` / `WarehouseTask.js` for V4. There is no `handlers/` subdirectory and no `ui5.yaml` `entities[].handler` config.
- Module shape is `MockDataContributor` with hooks (`fetchEntries`, `onAfterRead`, `onBeforeUpdateEntry`, `executeAction`, `getInitialDataSet`, etc.). `this.throwError(message, statusCode, messageData, isSAPMessage, headers, isGlobalRequestError)` raises an `ExecutionError` whose `messageData` becomes the response body.
- `this.base.*` delegates to default behavior. `this.entitySet`, `this.context`, etc. are injected at runtime.
- Authoritative source: read the existing handler files (`packages/demo-app/webapp/mockdata/v2/WarehouseOrderSet.js`, `WarehouseTaskSet.js`, V4 counterparts) for the proven shape. Only extend them; do not rewrite.

**Files:**

- Modify: `packages/demo-app/webapp/mockdata/v2/WarehouseOrderSet.js` (add `executeAction` for Lock / Unlock)
- Modify: `packages/demo-app/webapp/mockdata/v2/WarehouseTaskSet.js` (add `executeAction` for ConfirmWarehouseTaskProduct)
- Modify: `packages/demo-app/webapp/mockdata/v4/WarehouseOrder.js` (V4 mirror of Lock / Unlock)
- Modify: `packages/demo-app/webapp/mockdata/v4/WarehouseTask.js` (V4 mirror of Confirm)

Use `this.throwError(...)` for the LOCK rejection envelope (matching the shape used by the existing `onBeforeUpdateEntry` rejection in the WarehouseTaskSet handler). For state mutations, the mockserver's data store is reachable via `this.entitySet.fetchEntries(...)` plus direct mutation of the result, or via the mockserver's update hook surface; verify which is canonical by reading the fe-mockserver source paths cited in `WarehouseOrderSet.js`. The Step 1/2 code blocks below are illustrative of the LOGIC (find parent, check status, mutate) but the EXACT method names and types differ; align them with the contributor API the existing handlers already use.

- [ ] **Step 1: Implement V2 `executeAction` to mutate seed data in memory**

Inside the default export, replace the stub `executeAction` with:

```ts
executeAction(
	actionDefinition: { name: string; parameters: Record<string, unknown> },
	context: { entityStore: { get(setName: string, key: Record<string, unknown>): Record<string, unknown> | undefined; update(setName: string, key: Record<string, unknown>, patch: Record<string, unknown>): void } },
): unknown {
	const p = actionDefinition.parameters;
	const key = { Warehouse: p.Warehouse as string, WarehouseOrder: p.WarehouseOrder as string };
	const order = context.entityStore.get("WarehouseOrderSet", key);
	if (!order) {
		throw Object.assign(new Error("Not found"), { statusCode: 404, body: { error: { code: "EWM/404/002", message: { lang: "en", value: "Order not found" } } } });
	}
	if (actionDefinition.name === "LockWarehouseOrder") {
		context.entityStore.update("WarehouseOrderSet", key, { WarehouseOrderStatus: "LOCK", WarehouseOrderStatusName: "Locked" });
		return { ...order, WarehouseOrderStatus: "LOCK", WarehouseOrderStatusName: "Locked" };
	}
	if (actionDefinition.name === "UnlockWarehouseOrder") {
		const prior = order.WarehouseOrderStatus === "LOCK" ? "OPEN" : order.WarehouseOrderStatus;
		context.entityStore.update("WarehouseOrderSet", key, { WarehouseOrderStatus: prior, WarehouseOrderStatusName: prior === "OPEN" ? "Open" : String(order.WarehouseOrderStatusName) });
		return { ...order, WarehouseOrderStatus: prior };
	}
	if (actionDefinition.name === "ConfirmWarehouseTaskProduct") {
		// Needs WarehouseTask parameter, not WarehouseOrder; handled in warehouseTaskHandler if fe-mockserver routes action by entity type.
	}
	return undefined;
},
```

Verify how fe-mockserver exposes the entity store and which file receives bound-action calls. If bound actions land on their target entity type's handler, put `ConfirmWarehouseTaskProduct` in `warehouseTaskHandler.ts`; if they arrive at any handler for the service, keep the dispatch-by-name structure above and extend it.

- [ ] **Step 2: Implement `ConfirmWarehouseTaskProduct`**

Inside `warehouseTaskHandler.ts`:

```ts
executeAction(
	actionDefinition: { name: string; parameters: Record<string, unknown> },
	context: { entityStore: { get: (set: string, key: Record<string, unknown>) => Record<string, unknown> | undefined; update: (set: string, key: Record<string, unknown>, patch: Record<string, unknown>) => void } },
): unknown {
	if (actionDefinition.name !== "ConfirmWarehouseTaskProduct") return undefined;
	const p = actionDefinition.parameters;
	const taskKey = { Warehouse: p.Warehouse as string, WarehouseTask: p.WarehouseTask as string };
	const task = context.entityStore.get("WarehouseTaskSet", taskKey);
	if (!task) throw Object.assign(new Error("Task not found"), { statusCode: 404 });
	const orderKey = { Warehouse: task.Warehouse as string, WarehouseOrder: task.WarehouseOrder as string };
	const parent = context.entityStore.get("WarehouseOrderSet", orderKey);
	if (parent?.WarehouseOrderStatus === "LOCK") {
		throw Object.assign(new Error("Locked"), {
			statusCode: 400,
			body: {
				error: {
					code: "EWM/LOCK/001",
					message: { lang: "en", value: "Cannot confirm tasks of locked order" },
					innererror: {
						errordetails: [
							{ code: "EWM/LOCK/002", message: "Unlock the order before confirmation", severity: "error" },
						],
					},
				},
			},
		});
	}
	context.entityStore.update("WarehouseTaskSet", taskKey, {
		WarehouseTaskStatus: "CONF",
		ConfirmationUTCDateTime: new Date().toISOString(),
	});
	return { ...task, WarehouseTaskStatus: "CONF", ConfirmationUTCDateTime: new Date().toISOString() };
},
```

- [ ] **Step 3: Mirror in V4 handlers**

V4 bound-action dispatch usually arrives with the parent entity context injected. Adjust parameter reads accordingly. Response body is the mutated entity without the `d` envelope.

- [ ] **Step 4: Smoke-test via curl**

```bash
npm start --workspace=packages/demo-app
```

```bash
curl -sX POST "http://localhost:8080/sap/opu/odata/sap/API_WAREHOUSEORDER_2/LockWarehouseOrder?Warehouse='1710'&WarehouseOrder='1000001'" | head -20
curl -s "http://localhost:8080/sap/opu/odata/sap/API_WAREHOUSEORDER_2/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')?\$format=json" | head -10
```

Expected: first returns the mutated order with `WarehouseOrderStatus: "LOCK"`, second confirms persistence across calls.

- [ ] **Step 5: Commit**

```bash
git add packages/demo-app/webapp/mockdata/
git commit -m "feat(demo-app): wire EWM function imports in V2/V4 mock handlers"
```

---

## Task 11: ODataPromisifier view + read/mutation scenarios

Goal: `ODataPromisifier.view.xml` renders the V2 panel with read, create, update, remove buttons plus a result pane; V4 column renders the explainer.

**Files:**

- Modify: `packages/demo-app/webapp/view/ODataPromisifier.view.xml`
- Modify: `packages/demo-app/webapp/controller/ODataPromisifier.controller.ts`
- Modify: `packages/demo-app/webapp/i18n/i18n.properties`

- [ ] **Step 1: Add i18n keys**

```properties
promV2Header=V2 · ODataV2ModelPromisifier
promV4Header=V4 · native Promises
promRead=Read order 1000001
promReadExpand=Read with to_WarehouseTask
promCreate=Create demo order
promUpdate=Update TotalWeight (+1)
promRemove=Remove created order
promLastCall=Last call
promElapsedMs=elapsed (ms)
promStatusResolved=resolved
promStatusRejected=rejected
promV4Explainer=V4 ODataModel exposes Promises natively: bindContext(...).requestObject() for reads, bound action operations for mutations. No wrapper needed.
```

- [ ] **Step 2: Replace `ODataPromisifier.view.xml`**

```xml
<mvc:View controllerName="demo.util.app.controller.ODataPromisifier"
	xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m" xmlns:core="sap.ui.core" xmlns:form="sap.ui.layout.form">
	<Page title="{i18n>odataPromisifierPageTitle}" showNavButton="true" navButtonPress=".onNavBack">
		<content>
			<FlexBox renderType="Div" wrap="Wrap" class="sapUiSmallMargin">
				<Panel headerText="{i18n>promV2Header}" width="48%" class="sapUiTinyMarginEnd">
					<VBox class="sapUiSmallMargin">
						<HBox>
							<Button text="{i18n>promRead}" press=".onV2Read" class="sapUiTinyMarginEnd"/>
							<Button text="{i18n>promReadExpand}" press=".onV2ReadExpand"/>
						</HBox>
						<HBox class="sapUiSmallMarginTop">
							<Button text="{i18n>promCreate}" press=".onV2Create" class="sapUiTinyMarginEnd"/>
							<Button text="{i18n>promUpdate}" press=".onV2Update" class="sapUiTinyMarginEnd"/>
							<Button text="{i18n>promRemove}" press=".onV2Remove" type="Reject"/>
						</HBox>
						<Panel headerText="{i18n>promLastCall}" class="sapUiSmallMarginTop">
							<VBox class="sapUiSmallMargin">
								<Text text="{result>/operation}"/>
								<Text text="{result>/status}"/>
								<Text text="{result>/elapsedMs} {i18n>promElapsedMs}"/>
								<FormattedText htmlText="{= '<pre>' + ${result>/payload} + '</pre>'}"/>
							</VBox>
						</Panel>
					</VBox>
				</Panel>
				<Panel headerText="{i18n>promV4Header}" width="48%">
					<VBox class="sapUiSmallMargin">
						<FormattedText htmlText="{i18n>promV4Explainer}"/>
					</VBox>
				</Panel>
			</FlexBox>
		</content>
	</Page>
</mvc:View>
```

- [ ] **Step 3: Write the controller**

```ts
import V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import JSONModel from "sap/ui/model/json/JSONModel";
import ODataV2ModelPromisifier from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import BaseController from "./BaseController";

const V2_SERVICE_URL = "/sap/opu/odata/sap/API_WAREHOUSEORDER_2/";
const DEMO_ORDER_KEY = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')";
const DEMO_CREATED_KEY_TEMPLATE = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='9999999')";

/**
 * @namespace demo.util.app.controller
 */
export default class ODataPromisifier extends BaseController {
	private _promisifier?: ODataV2ModelPromisifier;

	public onInit(): void {
		const v2 = new V2ODataModel({ serviceUrl: V2_SERVICE_URL, useBatch: true });
		this.getView()!.setModel(v2, "v2");
		this._promisifier = new ODataV2ModelPromisifier(v2);
		this.getView()!.setModel(
			new JSONModel({ operation: "", status: "", elapsedMs: 0, payload: "" }),
			"result",
		);
		this.getOwnerComponent().getMessageHandler().attachToModel(v2);
	}

	public async onV2Read(): Promise<void> {
		await this._run("read", () => this._promisifier!.read(DEMO_ORDER_KEY, {}));
	}

	public async onV2ReadExpand(): Promise<void> {
		await this._run("read+expand", () =>
			this._promisifier!.read(DEMO_ORDER_KEY, {
				urlParameters: { $expand: "to_WarehouseTask" },
			}),
		);
	}

	public async onV2Create(): Promise<void> {
		await this._run("create", () =>
			this._promisifier!.create("/WarehouseOrderSet", {
				Warehouse: "1710",
				WarehouseOrder: "9999999",
				WarehouseOrderStatus: "OPEN",
				WarehouseOrderStatusName: "Open",
				CreationDateTime: "/Date(" + Date.now() + ")/",
				ExecutingResource: null,
				TotalWeight: "1.000",
				WeightUnit: "KG",
			}),
		);
	}

	public async onV2Update(): Promise<void> {
		await this._run("update", () =>
			this._promisifier!.update(DEMO_CREATED_KEY_TEMPLATE, { TotalWeight: "2.000" }),
		);
	}

	public async onV2Remove(): Promise<void> {
		await this._run("remove", () => this._promisifier!.remove(DEMO_CREATED_KEY_TEMPLATE));
	}

	private async _run(label: string, invoke: () => Promise<unknown>): Promise<void> {
		const t0 = performance.now();
		const resultModel = this.getView()!.getModel("result") as JSONModel;
		try {
			const payload = await invoke();
			resultModel.setData({
				operation: label,
				status: "resolved",
				elapsedMs: Math.round(performance.now() - t0),
				payload: JSON.stringify(payload, null, 2),
			});
		} catch (err) {
			resultModel.setData({
				operation: label,
				status: "rejected",
				elapsedMs: Math.round(performance.now() - t0),
				payload: String((err as Error).message ?? err),
			});
			this.getOwnerComponent()
				.getMessageHandler()
				.showError(label + " failed", { error: err as Error });
		}
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
```

Verify `ODataV2ModelPromisifier`'s actual public method signatures (`read`, `create`, `update`, `remove`, `callFunction`) by reading `packages/lib/src/odata/ODataV2ModelPromisifier.ts` and adjust call sites if any arguments differ.

- [ ] **Step 4: Run checks + smoke test**

Navigate to the OData Promisifier tile, click Read/Read+Expand/Create/Update/Remove in that order; verify the result pane shows resolved payloads and elapsed ms. Click Remove twice; the second invocation resolves or rejects depending on mockserver idempotency. Acceptance: resolved path fully exercised end-to-end.

- [ ] **Step 5: Commit**

```bash
git add packages/demo-app/webapp/view/ODataPromisifier.view.xml packages/demo-app/webapp/controller/ODataPromisifier.controller.ts packages/demo-app/webapp/i18n/i18n.properties
git commit -m "feat(demo-app): ODataV2ModelPromisifier read + mutation scenarios"
```

---

## Task 12: Promisifier callFunction scenarios

Goal: Lock/Unlock/Confirm function-import calls exercised via `ODataV2ModelPromisifier.callFunction`, with the parent-LOCK rejection visible in the result pane.

**Files:**

- Modify: `packages/demo-app/webapp/view/ODataPromisifier.view.xml`
- Modify: `packages/demo-app/webapp/controller/ODataPromisifier.controller.ts`
- Modify: `packages/demo-app/webapp/i18n/i18n.properties`

- [ ] **Step 1: Add buttons + i18n keys**

i18n:

```properties
promLock=Lock 1000001
promUnlock=Unlock 1000001
promConfirm=Confirm first task of 1000002
promConfirmLocked=Confirm first task of 1000091 (rejects)
```

View (inside the V2 panel, after the Create/Update/Remove row):

```xml
<HBox class="sapUiSmallMarginTop">
	<Button text="{i18n>promLock}" press=".onV2Lock" class="sapUiTinyMarginEnd"/>
	<Button text="{i18n>promUnlock}" press=".onV2Unlock" class="sapUiTinyMarginEnd"/>
	<Button text="{i18n>promConfirm}" press=".onV2Confirm" class="sapUiTinyMarginEnd"/>
	<Button text="{i18n>promConfirmLocked}" press=".onV2ConfirmLocked" type="Reject"/>
</HBox>
```

- [ ] **Step 2: Add handlers to the controller**

```ts
public async onV2Lock(): Promise<void> {
	await this._run("LockWarehouseOrder", () =>
		this._promisifier!.callFunction("/LockWarehouseOrder", {
			method: "POST",
			urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
		}),
	);
}

public async onV2Unlock(): Promise<void> {
	await this._run("UnlockWarehouseOrder", () =>
		this._promisifier!.callFunction("/UnlockWarehouseOrder", {
			method: "POST",
			urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
		}),
	);
}

public async onV2Confirm(): Promise<void> {
	await this._run("ConfirmWarehouseTaskProduct", () =>
		this._promisifier!.callFunction("/ConfirmWarehouseTaskProduct", {
			method: "POST",
			urlParameters: { Warehouse: "1710", WarehouseTask: "2000002", ActualQuantity: "1.000", UnitOfMeasure: "PC" },
		}),
	);
}

public async onV2ConfirmLocked(): Promise<void> {
	await this._run("ConfirmWarehouseTaskProduct (locked)", () =>
		this._promisifier!.callFunction("/ConfirmWarehouseTaskProduct", {
			method: "POST",
			urlParameters: { Warehouse: "1710", WarehouseTask: "2000010", ActualQuantity: "1.000", UnitOfMeasure: "PC" },
		}),
	);
}
```

- [ ] **Step 3: Run checks + smoke test**

Click Lock, Unlock, Confirm, Confirm locked in order. Verify:

- Lock resolves with order status `LOCK`.
- Unlock resolves with status back to `OPEN` or `STRT`.
- Confirm (on 2000002 / 1000002) resolves with task status `CONF`.
- Confirm locked (on 2000010 / 1000091) rejects; result pane shows rejection, MessagePopover shows the two-item envelope.

- [ ] **Step 4: Commit**

```bash
git add packages/demo-app/webapp/view/ODataPromisifier.view.xml packages/demo-app/webapp/controller/ODataPromisifier.controller.ts packages/demo-app/webapp/i18n/i18n.properties
git commit -m "feat(demo-app): ODataV2ModelPromisifier callFunction scenarios"
```

---

## Task 13: Final polish and check

Goal: zero lint/type/ui5lint/fmt issues, i18n fully migrated, no leftover console warnings during normal navigation.

**Files:** no new; touches whatever surfaces during review.

- [ ] **Step 1: Full check**

```bash
npm run check
```

Fix anything that fails. Expected: all four sub-steps pass.

- [ ] **Step 2: Grep for string literals that should be i18n**

```bash
grep -nE "text=\"[A-Z]" packages/demo-app/webapp/view/MessagingOData.view.xml packages/demo-app/webapp/view/ODataPromisifier.view.xml packages/demo-app/webapp/fragment/DispatchedMessagesDialog.fragment.xml
```

Expected: the only matches are bindings starting with `{` or `{i18n>`, or property-unrelated attributes. Anything literal-English that should be translated: migrate to a new i18n key and commit.

- [ ] **Step 3: Grep for em-dashes in new files**

```bash
grep -nE "—" packages/demo-app/webapp/view/MessagingOData.view.xml packages/demo-app/webapp/view/ODataPromisifier.view.xml packages/demo-app/webapp/fragment/DispatchedMessagesDialog.fragment.xml packages/demo-app/webapp/controller/MessagingOData.controller.ts packages/demo-app/webapp/controller/ODataPromisifier.controller.ts packages/demo-app/webapp/mockdata/v2/handlers/*.ts packages/demo-app/webapp/mockdata/v4/handlers/*.ts packages/demo-app/webapp/i18n/i18n.properties
```

Expected: no output.

- [ ] **Step 4: Manual end-to-end smoke sweep**

Start the dev server, walk the Overview tiles and confirm:

1. Messaging + OData: each scenario button in each column produces the expected outcome as described in the spec's scenario table.
2. OData Promisifier: each V2 button succeeds or rejects as expected; V4 panel renders the explainer.
3. Navigate away and back twice; no exceptions in the browser console.

- [ ] **Step 5: Commit any polish fixes**

If step 2 or 3 required edits:

```bash
git add -p
git commit -m "chore(demo-app): polish i18n and wording"
```

Otherwise no commit needed.

- [ ] **Step 6: Run baseline test suite**

```bash
npm test
```

Expected: 811 (or more) QUnit tests pass. No regressions; the feature does not modify `packages/lib`.

---

## Self-review notes

- **Spec coverage:** Every scenario in the spec's scenario table maps to a task (Tasks 5-12). Function imports, dispatcher-to-DialogManager, custom parser, Layer C, client validation, and promisifier read/mutate/callFunction all have dedicated task steps. File layout matches Section "Architecture and file layout" in the spec.
- **Version-sensitive areas flagged:** fe-mockserver handler config keys (Task 6 Step 4), V2 `ODataMessageParser` internal method names (Task 7 Step 2), `DialogManager.open()` option names (Task 8 Step 3), fe-mockserver entity store API (Task 10 Step 1), `ODataV2ModelPromisifier` method signatures (Task 11 Step 3). Each callout points at the authoritative source so implementation can reconcile quickly.
- **Risk deferred:** if bound actions don't dispatch cleanly on the V4 mock, Task 10 Step 3 falls back to a V4 explainer instead of live wiring; the V4 column's Lock/Unlock/Confirm buttons in the messaging view would also switch to disabled with tooltips. Acceptable because the library's V4 story is primarily "use it natively"; the demo's teaching goal is met by the V2 path.
