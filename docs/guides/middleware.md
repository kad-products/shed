# Middleware

`@kad-products/shed/middleware` exports three RedwoodSDK middleware functions for use in a Cloudflare Workers app.

Middleware in RedwoodSDK runs in a chain — each function receives the request (and optionally the response) and can either return a `Response` to short-circuit, mutate headers on the existing response, or return nothing to pass through.

## `botMiddleware`

Blocks the React DevTools probe (`installHook.js.map`) that generates noise in logs during development.

```ts
import { botMiddleware } from '@kad-products/shed/middleware';

export default defineApp([botMiddleware, ...routes]);
```

Returns a 405 response for matching requests, `undefined` otherwise.

## `createCorsMiddleware`

Factory that returns a CORS middleware scoped to a specific set of routes and their allowed methods. Only the paths you explicitly configure will have CORS headers applied.

```ts
import { createCorsMiddleware } from '@kad-products/shed/middleware';

const corsMiddleware = createCorsMiddleware({
	'/api/import': ['POST'],
	'/api/export': ['GET', 'POST'],
});

export default defineApp([corsMiddleware, ...routes]);
```

For `OPTIONS` preflight requests on a configured path, it returns a `204` response with the appropriate CORS headers. For other methods on a configured path, it appends CORS headers to the existing response. Requests without an `Origin` header or on unconfigured paths pass through unchanged.

## `headersMiddleware`

Sets a standard set of security response headers. Designed to run on every response.

```ts
import { headersMiddleware } from '@kad-products/shed/middleware';

export default defineApp([headersMiddleware, ...routes]);
```

Headers set on every response:

| Header                      | Value                                     |
| --------------------------- | ----------------------------------------- |
| `X-Content-Type-Options`    | `nosniff`                                 |
| `Referrer-Policy`           | `no-referrer`                             |
| `Permissions-Policy`        | `geolocation=(), microphone=(), camera=()` |
| `Content-Security-Policy`   | see below                                 |

`Strict-Transport-Security` is additionally set in production (`VITE_IS_DEV_SERVER` is falsy), forcing HTTPS for two years.

### Content Security Policy

The CSP is built from a fixed set of directives tuned for RedwoodSDK apps:

- Scripts: `'self'`, `'unsafe-eval'`, the per-request nonce, and Cloudflare Turnstile
- Styles: `'self'`, `'unsafe-inline'`, Google Fonts
- Fonts: `'self'`, Google Fonts CDN
- Images: `'self'`, data URIs, blobs
- Frames: `'self'`, Cloudflare Turnstile
- Connect: `'self'`, all HTTPS origins (plus `http://localhost:*` in dev)

The `nonce` value comes from `rw.nonce` on the request info object, which RedwoodSDK sets automatically.
