# `ui5/misc/util/websocket/RetryStrategy`

Source: [`packages/lib/src/websocket/RetryStrategy.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/websocket/RetryStrategy.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/websocket/RetryStrategy)

```ts
import type {
	RetryStrategyOptions
} from "ui5/misc/util/websocket/RetryStrategy";
```

#### `RetryStrategyOptions` (interface, named export, type-only import, @since 0.1.0)

Configuration for the exponential backoff retry strategy. Invalid numeric values (negative, `NaN`, or `Infinity`) log a warning and fall back to their defaults.

Members: `initialDelay?: number | undefined`, `maxDelay?: number | undefined`, `maxAttempts?: number | undefined`, `maxJitter?: number | undefined`
