# Response Helpers

`@kad-products/shed/response` exports helpers for consistent HTTP responses and server action state. Everything is built around `Outcome[]` — a typed list of events from a request.

## Types

### `Outcome`

An outcome describes a single event from a request, usually an error or warning:

```ts
type Outcome = {
	severity: 'error' | 'warn';
	message: string;
	field?: string;      // Dot-joined path ('username', 'address.street') — absent for form-level outcomes
	code?: string;       // Machine-readable code ('VALIDATION', 'ACCESS_DENIED', 'STEP_ERROR', 'INTERNAL_ERROR')
	retryable?: boolean;
	recovering?: boolean;
	diagnostics?: Record<string, unknown>; // Dev-only debug info (not in message)
};
```

### `ActionState<T>`

The return type for server actions. A discriminated union on the presence of `data`:

```ts
type ActionState<T> = { data: T; outcomes?: Outcome[] } | { outcomes: Outcome[] };
```

Narrow by `'data' in result`:

```ts
const result = await savePost(input);

if (!('data' in result)) {
	// result.outcomes: Outcome[]
	return;
}
// result.data: T (TypeScript narrows here)
```

Outcomes are optional on the success branch: a clean success returns `{ data }` with no outcomes.

## `outcomesFromError`

```ts
outcomesFromError(err: unknown, fallbackMessage: string, verboseErrors: boolean): Outcome[]
```

Converts a caught error to an `Outcome[]`. Used internally by `actionFailure` and `apiFailure`, but exported for custom handlers.

| Error type                          | `message`                       | `code`             | Notes                                                                 |
| ----------------------------------- | ------------------------------- | ------------------ | --------------------------------------------------------------------- |
| Zod-like (has `issues`)             | Issue message                   | `'VALIDATION'`     | One outcome per issue; `field` set from `issue.path`                  |
| `AccessError`                       | `err.message`                   | `'ACCESS_DENIED'`  | —                                                                     |
| `StepError`                         | `devMessage` or `publicMessage` | `'STEP_ERROR'`     | `verboseErrors` selects which message; `retryable` forwarded          |
| `RepositoryError` with `code < 500` | `err.message`                   | error name         | —                                                                     |
| Other / `RepositoryError >= 500`    | `fallbackMessage`               | `'INTERNAL_ERROR'` | When `verboseErrors` is true, `diagnostics` carries `{ type, chain }` |

For the `INTERNAL_ERROR` case, `message` is always `fallbackMessage` regardless of `verboseErrors` — the actual error detail goes into `diagnostics.chain`, not the message. This keeps displayed messages stable while preserving debug information for tooling.

## API helpers

These return a `Response` and are for use in HTTP route handlers. The JSON body is `{ data }`, `{ data, outcomes }`, or `{ outcomes }`.

### `apiSuccess`

```ts
apiSuccess<T>(data: T, status = 200): Response
```

```ts
import { apiSuccess } from '@kad-products/shed/response';

return apiSuccess(post);       // 200
return apiSuccess(post, 201);  // 201 Created
```

### `apiPartial`

```ts
apiPartial<T>(data: T, outcomes: Outcome[], status = 200): Response
```

For responses that partially succeeded with warnings the caller should know about:

```ts
return apiPartial(post, [{ severity: 'warn', message: 'Draft saved, publish pending approval' }]);
```

### `apiFailure`

```ts
apiFailure(err: unknown, fallbackMessage: string, verboseErrors: boolean): Response
```

Converts a caught error to an error `Response`. Delegates to `outcomesFromError` for the outcome list and sets the HTTP status automatically (400 for Zod/access errors, `StepError.code` for step errors, 500 otherwise).

```ts
import { apiFailure } from '@kad-products/shed/response';

try {
	// ...
} catch (err) {
	return apiFailure(err, 'Failed to save post', isDev);
}
```

Wrap at the application layer to avoid threading `isDev` everywhere:

```ts
// src/api/utils.ts
import { apiFailure as _apiFailure } from '@kad-products/shed/response';

export function apiFailure(err: unknown, fallbackMessage = 'An error occurred'): Response {
	return _apiFailure(err, fallbackMessage, import.meta.env.DEV);
}
```

## Action helpers

These return `ActionState<T>` and are for use in server actions.

### `actionSuccess`

```ts
actionSuccess<T>(data: T): ActionState<T>
```

```ts
import { actionSuccess } from '@kad-products/shed/response';

return actionSuccess(result);
```

### `actionPartial`

```ts
actionPartial<T>(data: T, outcomes: Outcome[]): ActionState<T>
```

For actions that succeeded with non-fatal warnings:

```ts
return actionPartial(result, [{ severity: 'warn', message: 'Some items were skipped' }]);
```

### `actionFailure`

Two overloads:

```ts
// Pass outcomes directly
actionFailure<T>(outcomes: Outcome[]): ActionState<T>

// Convert a caught error
actionFailure<T>(err: unknown, fallbackMessage: string, verboseErrors: boolean): ActionState<T>
```

Use the first overload when you are constructing the failure yourself — known field errors, access denials, etc. Use the second in `catch` blocks:

```ts
import { actionFailure } from '@kad-products/shed/response';

// Known field error
return actionFailure([{ severity: 'error', message: 'Username is already taken', field: 'username' }]);

// Caught error — Zod, StepError, AccessError, and plain Error all handled
try {
	// ...
} catch (err) {
	return actionFailure(err, 'Failed to save post', isDev);
}
```

Zod parse errors passed to the second overload produce one outcome per issue with `field` set, the same as `outcomesFromError`. There is no separate validation-error helper.

## `toFormErrors`

```ts
toFormErrors<T>(state: ActionState<T>): { form?: string; fields: Record<string, string> } | undefined
```

Converts an `ActionState` into the shape TanStack Form expects from an `onSubmitAsync` validator. Returns `undefined` when `'data' in state` (no errors to surface). Otherwise filters to `severity === 'error'` outcomes and returns `form` for form-level errors and `fields` for field-level errors. Multiple messages per field are joined with `', '`.

```ts
import { toFormErrors } from '@kad-products/shed/response';

const form = useAppForm({
	validators: {
		onSubmitAsync: async ({ value }) => {
			const result = await savePost(value);
			return toFormErrors(result);
		},
	},
});
```

This routes server errors through TanStack Form's internal error state, so field errors appear alongside client-side validation errors in `<FieldError />` components, and form-level errors are available via `form.state.errorMap.onSubmit.form`.

`warn`-severity outcomes are ignored by `toFormErrors` — they do not surface as form errors. Use them for informational callouts that don't block submission.
