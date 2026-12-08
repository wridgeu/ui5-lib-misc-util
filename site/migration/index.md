---
next: false
---

<script setup>
import { data as changelog } from "./changelog.data";
</script>

# Compatibility & Releases

## Consuming on OpenUI5 < 1.127

- **OpenUI5 1.120-1.126 CSS custom-property fallbacks**: see [Using the library on OpenUI5 1.120-1.126](/guides/getting-started/installation#using-the-library-on-openui5-1120-1126).
- **Post-1.118 / 1.119 / 1.120 internal API compatibility table**: see [Extraction Guide](/guides/getting-started/extraction-guide#api-compatibility-reference).

## Upgrading Between `ui5-lib-misc-util` Versions

<MigrationView :releases="changelog.releases" />
