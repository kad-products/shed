# API Reference

`@kad-products/shed` is organized into focused modules that allow you to import only what you need.

| Module                                    | Description                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| [browser-sessions](/api/browser-sessions) | Durable Object-backed session management with HMAC-signed cookies        |
| [crypto](/api/crypto)                     | AES-256-GCM encryption with key rotation support                         |
| [errors](/api/errors)                     | Shared error types with HTTP status codes                                |
| [logger](/api/logger)                     | Structured logging utilities for every Cloudflare runtime context        |
| [middleware](/api/middleware)              | CORS, security headers, and bot protection middleware                    |
| [response](/api/response)                 | API and server action response helpers with Zod and error awareness      |
| [utils](/api/utils)                       | Small utilities: UUID validation and error flattening                    |
| [worker-error](/api/worker-error)         | Top-level error handler and fallback UI for RedwoodSDK apps              |
