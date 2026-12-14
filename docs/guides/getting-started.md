# Getting Started

## Installation

`@kad-products/shed` is published to GitHub Package Registry. Add the registry to your project's `.npmrc`:

```
@kad-products:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=YOUR_GITHUB_PAT
```

Then install:

```sh
pnpm add @kad-products/shed
```

There is no top-level `@kad-products/shed` import. Each module is imported by path:

```ts
import { handlePageError } from '@kad-products/shed/worker-error';
import { createRequestLogger } from '@kad-products/shed/logger';
// ...
```

## Worker bootstrap

A typical RedwoodSDK worker sets up error handling, middleware, and logging together. Here's a minimal starting point:

```ts
// src/worker.ts
import { defineApp } from 'rwsdk/worker';
import { botMiddleware, headersMiddleware } from '@kad-products/shed/middleware';
import { handlePageError } from '@kad-products/shed/worker-error';
import { BrowserSessionDurableObject } from '@kad-products/shed/browser-sessions';
import { routes } from './routes';

export { BrowserSessionDurableObject };

export default defineApp([
	botMiddleware,
	headersMiddleware,
	...otherMiddleware,
	render(AppDocument, [
		except<RequestInfo<DefaultAppContext>>(handlePageError),
		route('/', Pages__home),
		route('*', Pages__not_found),
	]),
]);

```

`handlePageError` handles both page navigations (renders a fallback UI) and server action requests (returns a JSON error response the form layer can consume). `botMiddleware` suppresses React DevTools noise; `headersMiddleware` sets security headers on every response.

## Adding a request logger

`createLoggerMiddleware` returns a middleware that creates a per-request logger and attaches it to `ctx.logger`. It takes a callback to determine `isDev` from your env:

```ts
// src/worker.ts
import { createLoggerMiddleware } from '@kad-products/shed/middleware';

const loggerMiddleware = createLoggerMiddleware(import.meta.env.DEV);
```

For TypeScript to know that `ctx.logger` exists everywhere, augment `DefaultAppContext` once in your app:

```ts
// src/types.ts
import type { Logger } from '@kad-products/shed/logger';

declare module 'rwsdk/worker' {
	interface DefaultAppContext {
		logger: Logger;
	}
}
```

Then use it anywhere you have access to `ctx`:

```ts
ctx.logger.info('Processing request', { userId });
ctx.logger.error('Something failed', { error });
```

See the [Logging guide](./logging) for the full logger API, context-specific factories (Durable Object, Queue, Workflow), and log levels.

## Route handlers

Use the response helpers and error types together in route handlers:

```ts
// src/api/posts.ts
import { NoRecordFoundError } from '@kad-products/shed/errors';
import { apiSuccessResponse, apiErrorResponse } from '@kad-products/shed/response';

export async function GET({ ctx, params }: RouteInfo) {
	const verboseErrors = ctx.env.ENVIRONMENT !== 'production';
	try {
		const post = await db.query.posts.findFirst({ where: eq(posts.id, params.id) });
		if (!post) throw new NoRecordFoundError('Post');
		return apiSuccessResponse(post);
	} catch (err) {
		return apiErrorResponse(err, 'Failed to load post', verboseErrors);
	}
}
```

`NoRecordFoundError` has a built-in 404 status code — `apiErrorResponse` surfaces it directly without needing `verboseErrors`. See the [Error Classes guide](./errors) and [Responses guide](./response) for the full picture.

## Server actions

For server actions, use the action response helpers:

```ts
import { actionSuccessResponse, actionErrorResponse, actionValidationError } from '@kad-products/shed/response';
import { postSchema } from '../schemas';

export async function createPost(formData: FormData) {
	const result = postSchema.safeParse(Object.fromEntries(formData));
	if (!result.success) {
		return actionValidationError(result.error.flatten().fieldErrors);
	}
	try {
		const post = await db.insert(posts).values(result.data).returning().get();
		return actionSuccessResponse(post, 201);
	} catch (err) {
		return actionErrorResponse(err, 'Failed to create post', import.meta.env.DEV);
	}
}
```

The returned `ActionState` integrates with TanStack Form via `toFormErrors`. See the [Responses guide](./response) for details.

## Next steps

- [Error Classes](./errors) — full error hierarchy and HTTP status code mapping
- [Logging](./logging) — structured logging for every Cloudflare runtime context
- [Middleware](./middleware) — CORS, security headers, bot protection
- [Responses](./response) — API and action response helpers, `toFormErrors`
- [Browser Sessions](./browser-sessions) — Durable Object session management
- [Encryption](./crypto) — AES-256-GCM encryption with key rotation
- [Worker Error](./worker-error) — error handler and fallback UI
