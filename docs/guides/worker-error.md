# Worker Error

`@kad-products/shed/worker-error` exports the top-level error handler for RedwoodSDK apps and the React fallback component it renders.

## `handlePageError`

```ts
handlePageError(error: unknown, { request }: { request: Request }): Response | JSX.Element
```

Pass this to your RedwoodSDK app as the `error` handler:

```ts
import { handlePageError } from '@kad-products/shed/worker-error';

export default defineApp(routes, { error: handlePageError });
```

It branches on the type of request and error:

| Condition                             | Result                                               |
| ------------------------------------- | ---------------------------------------------------- |
| `error instanceof Response`           | Returns the Response (redirects are control flow)    |
| Action request (`__rsc_action_id`)    | Returns a JSON `ActionState` with `errors._form`     |
| Page request                          | Renders `<RootErrorHandler error={error} />`         |

For action requests, `AccessError` codes are surfaced directly. All other errors return 500 with `error.message`.

## `RootErrorHandler`

The fallback UI component rendered on unhandled page errors. In development (`import.meta.env.DEV`), it shows the error message and stack trace. In production, it shows a generic "Something went wrong" message.

```tsx
import { RootErrorHandler } from '@kad-products/shed/worker-error';

// Use directly if you need a custom error boundary
<RootErrorHandler error={error} />
```

It accepts `error: unknown` — non-Error values are coerced to strings via `String(error)`.
