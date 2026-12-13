# Browser Sessions

`@kad-products/shed/browser-sessions` provides Durable Object-backed session management with HMAC-signed cookies. Each session lives in its own Durable Object instance, keyed by the unsigned session ID.

## Setup

### Cloudflare binding

Add the Durable Object binding to your `wrangler.jsonc`:

```jsonc
{
	"durable_objects": {
		"bindings": [{ "name": "DO_BROWSER_SESSION", "class_name": "BrowserSessionDurableObject" }]
	},
	"migrations": [{ "tag": "v1", "new_classes": ["BrowserSessionDurableObject"] }]
}
```

### Environment variables

```ts
// src/worker.ts
interface Env {
	DO_BROWSER_SESSION: DurableObjectNamespace<BrowserSessionDurableObject>;
	BROWSER_SESSION_SIGNING_KEY: string; // random secret, min 32 chars
	SESSION_ID_COOKIE_KEY: string;       // e.g. "session_id"
	SESSION_TIMEOUT_SECONDS: number;     // e.g. 86400 for 24h
}
```

### Export the Durable Object class

```ts
// src/worker.ts
export { BrowserSessionDurableObject } from '@kad-products/shed/browser-sessions';
```

## `Session` type

```ts
type Session = {
	sessionId: string;
	userId?: string | null;
	lastAccessedAt: number;
};
```

The base session stores a `sessionId`, an optional `userId`, and a `lastAccessedAt` timestamp. The DO updates `lastAccessedAt` on every read and enforces `SESSION_TIMEOUT_SECONDS`.

## Loading a session

```ts
import { loadSessionFromRequest } from '@kad-products/shed/browser-sessions';

const session = await loadSessionFromRequest(env, request, headers);
// session is null if no cookie, invalid signature, expired, or missing from storage
```

Returns `null` on any error (invalid/expired/missing) and clears the cookie so the client starts fresh.

## Saving a session

```ts
import { saveSession } from '@kad-products/shed/browser-sessions';

// Create a new session (pass null to generate a fresh session ID)
const session = await saveSession(env, request.url, null, headers, { userId: user.id });

// Update an existing session (pass the existing unsigned session ID)
const session = await saveSession(env, request.url, existingSessionId, headers, { userId: user.id });
```

Generates a signed cookie and sets it on `headers` via `Set-Cookie`.

## Clearing a session

```ts
import { clearSession } from '@kad-products/shed/browser-sessions';

await clearSession(env, request, headers);
```

Revokes the Durable Object state and clears the cookie.

## How it works

Each session cookie stores a base64-encoded `unsignedSessionId:signature` pair. The signature is an HMAC-SHA-256 of the session ID, computed with `BROWSER_SESSION_SIGNING_KEY`. On every request, the signature is verified before the session ID is used to look up the Durable Object — unsigned or tampered IDs are rejected before they reach the DO.

The Durable Object stores the session data in its own KV storage. Each read updates `lastAccessedAt` and re-checks the timeout. Expired sessions throw, causing `loadSessionFromRequest` to return `null` and clear the cookie.
