---
status: completed
date: 2026-09-13
---

# UI5 Modernization - Unfixable Issues

This document lists issues that could not be automatically fixed.

Generated: 2026-09-13

Run summary and non-blocking follow-ups: [MODERNIZATION-REPORT.md](./MODERNIZATION-REPORT.md).

## Summary

- Total unfixable issues: 2

## Issues by File

### packages/lib/src/manifest.json

Both issues are deferred, not blocked technically. Manifest Version 2 requires `minUI5Version` 1.136.0 or higher, but the library's supported baseline is OpenUI5 1.127.0 (see [README.md](../../../README.md) and [packages/lib/README.md](../../../packages/lib/README.md)). Migrating would drop supported versions 1.127 to 1.135. The file stays excluded via [packages/lib/ui5lint.config.mjs](../../../packages/lib/ui5lint.config.mjs) because ui5lint 1.20 has no per-rule configuration (only `files`, `ignores`, `ui5Config`).

The demo app (`packages/demo-app/webapp/manifest.json`, pinned to OpenUI5 1.140.0) was migrated to Manifest Version 2 with `minUI5Version` 1.140.0 in the same step.

#### Issue 1

- **Rule**: `no-outdated-manifest-version`
- **Line**: 1:1
- **Error**: manifest.json must be migrated to Version 2.
- **Attempted Fix**: None; deferred by design.
- **Reason Not Fixed**: Manifest Version 2 implies `minUI5Version` >= 1.136.0, below which the library must still load.
- **Suggested Manual Action**: When the supported baseline is raised to 1.136+, set root `_version` to `"2.0.0"`, then remove the `src/manifest.json` ignore from `packages/lib/ui5lint.config.mjs`.

#### Issue 2

- **Rule**: `no-legacy-ui5-version-in-manifest`
- **Line**: 16:13
- **Error**: Use UI5 version 1.136.0 or higher in manifest.json.
- **Attempted Fix**: None; deferred by design.
- **Reason Not Fixed**: `minUI5Version` 1.127.0 is the documented supported baseline; raising it is a breaking change for consumers on 1.127 to 1.135.
- **Suggested Manual Action**: Raise the baseline to 1.136+ (README badges and baseline notes, `packages/lib/ui5.yaml` pin, `@openui5/types`, CLAUDE.md), then set `minUI5Version` accordingly together with Issue 1.
