# Guides

Practical walkthroughs for using `@kad-products/shed` in a RedwoodSDK Cloudflare Workers app.

## Reference

- [Error Classes](./errors): `AccessError`, `RepositoryError` subclasses, and `StepError`, plus how they map to HTTP responses
- [Logging](./logging): structured loggers for each Cloudflare runtime context, and guidelines for choosing log levels
- [Encryption](./crypto): AES-256-GCM encryption for values at rest, and key rotation with `parseKeyRing`
- [Middleware](./middleware): CORS, security headers, and bot protection for RedwoodSDK apps
- [Responses](./response): consistent HTTP and server action response helpers with Zod and error awareness
