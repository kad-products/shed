# Guides

Practical walkthroughs for using `@kad-products/shed` in a RedwoodSDK Cloudflare Workers app.

## [Getting Started](./getting-started)

Installation, worker bootstrap, logging, route handlers, and server actions — a minimal working app with links to deeper guides.

## Reference

- [Error Classes](./errors): `AccessError`, `RepositoryError` subclasses, and `StepError`, plus how they map to HTTP responses
- [Logging](./logging): structured loggers for each Cloudflare runtime context, and guidelines for choosing log levels
- [Encryption](./crypto): AES-256-GCM encryption for values at rest, and key rotation with `parseKeyRing`
- [Middleware](./middleware): CORS, security headers, and bot protection for RedwoodSDK apps
- [Responses](./response): consistent HTTP and server action response helpers with Zod and error awareness
- [Browser Sessions](./browser-sessions): Durable Object-backed session management with HMAC-signed cookies
- [Worker Error](./worker-error): top-level error handler and fallback UI for RedwoodSDK page and action requests
