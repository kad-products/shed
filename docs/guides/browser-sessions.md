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
	"exports": {
		"BrowserSessionDurableObject": { "type": "durable-object", "storage": "sqlite" }
	}
}
```

And then run `pnpm types:generate` (or something similar in your project) to regenerate the type definitions from the `wrangler.jsonc` changes.

### Environment variables

The below interface is exported from the module should you need it anywhere

```ts
// src/your/code/that/needs/sessions
// import { BrowserSessionEnv } from '@kad-products/shed/browser-sessions';
interface BrowserSessionEnv {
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

`Session` is a generic type with an optional `TExtra` parameter for app-specific fields:

```ts
// import { Session } from '@kad-products/shed/browser-sessions';
type Session<TExtra extends Record<string, unknown> = Record<never, never>> = {
	sessionId: string;
	userId?: string | null;
	lastAccessedAt: number;
} & TExtra;
```

With no type argument, `Session` is just the three base fields. The DO updates `lastAccessedAt` on every read and enforces `SESSION_TIMEOUT_SECONDS`.

### Extending the session type

If your app stores extra data in the session (a challenge string for passkey flows, permission overrides, etc.), define a local type alias that fills in `TExtra`:

```ts
// src/types/session.ts
import type { Session } from '@kad-products/shed/browser-sessions';

type AppSession = Session<{
	challenge?: string | null;
	permissionsOverride?: string[];
}>;
```

Pass the type argument wherever you call `saveSession` or `loadSessionFromRequest` and you'll get the extended shape back:

```ts
import { loadSessionFromRequest, saveSession } from '@kad-products/shed/browser-sessions';
import type { AppSession } from '@/types';

// Returns AppSession | null — challenge and permissionsOverride are typed
const session = await loadSessionFromRequest<AppSession>(env, request, headers);

// sessionData is Partial<AppSession> — challenge is a known key
await saveSession<AppSession>(env, request.url, session?.sessionId ?? null, headers, {
	challenge: options.challenge,
});
```

The generic is an assertion about shape, not a runtime transform. `saveSession` stores whatever you pass; `loadSessionFromRequest` casts the DO's response to `TExtra`. It's your responsibility to ensure the data written matches the type you read back.

## Middleware

`sessionMiddleware` loads the session on every request and attaches it to `ctx.session`. Add it to your `defineApp` chain after the logger:

```ts
// src/worker.tsx
import { sessionMiddleware } from '@kad-products/shed/middleware';

export default defineApp([loggerMiddleware, sessionMiddleware, ...routes]);
```

Augment `DefaultAppContext` so `ctx.session` is typed everywhere. If you're using an extended session type, use that instead of the base `Session`:

```ts
// src/types/app-context.ts
import type { Logger } from '@kad-products/shed/logger';
import type { AppSession } from '@/types';

export interface AppContext {
	user?: UserDBRead | undefined;
	session?: AppSession | null;
	logger: Logger;
	apiKey?: ApiKeyDBRead;
}
```

On any error (invalid cookie, expired session, DO failure), `ctx.session` is set to `null` and the middleware continues — it never throws.

## Loading a session manually

Normally you wouldn't need to do this if you're using the middleware but it's available in the event that you do need it.

```ts
import { loadSessionFromRequest } from '@kad-products/shed/browser-sessions';

// Base session — only the three core fields are typed
const session = await loadSessionFromRequest(env, request, headers);

// Extended session — pass your app's session type to get the extra fields typed
const session = await loadSessionFromRequest<AppSession>(env, request, headers);

// session is null if no cookie, invalid signature, expired, or missing from storage
```

Returns `null` on any error (invalid/expired/missing) and clears the cookie so the client starts fresh.

## Saving a session

Through normal operations (often authentication related) you'll need to save the user's session. The `saveSession()` function is your way to do that.

```ts
import { saveSession } from '@kad-products/shed/browser-sessions';

// Create a new session (pass null to generate a fresh session ID)
const session = await saveSession(env, request.url, null, headers, { userId: user.id });

// Update an existing session (pass the existing unsigned session ID)
const session = await saveSession(env, request.url, existingSessionId, headers, { userId: user.id });

// With an extended session type — sessionData is typed as Partial<AppSession>
const session = await saveSession<AppSession>(env, request.url, existingSessionId, headers, {
	userId: user.id,
	challenge: null,
});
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
