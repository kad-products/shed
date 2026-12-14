# Error Classes

`@kad-products/shed/errors` provides three error classes for different failure contexts: `AccessError` for authorization failures, the `RepositoryError` family for data-layer failures, and `StepError` for Cloudflare Workflow steps.

## `AccessError`

Signals that the caller is not permitted to perform an operation. Carry the HTTP status code alongside the message so the API layer can respond correctly without needing to inspect the message string.

```ts
import { AccessError } from '@kad-products/shed/errors';

throw new AccessError(403, 'You do not have permission to delete this resource');
throw new AccessError(401, 'Authentication required');
```

| Argument  | Type     | Description                           |
| --------- | -------- | ------------------------------------- |
| `code`    | `number` | HTTP status code (typically 401, 403) |
| `message` | `string` | Human-readable error message          |

## Repository errors

The repository layer throws typed errors that carry an HTTP status code, so the API layer can convert them to responses without a switch statement.

All repository error classes extend the abstract `RepositoryError` base, so you can catch any of them with a single `instanceof RepositoryError` check while still being able to target specific types when needed.

### `NoRecordFoundError`

A query returned no rows when at least one was expected. Default code is `404`.

```ts
import { NoRecordFoundError } from '@kad-products/shed/errors';

throw new NoRecordFoundError('Post');
// message: "Post not found"
// code: 404
```

Pass a second argument to override the code. Use this when a missing row indicates an infrastructure failure rather than a user-facing 404 — for example, when `.returning()` on an upsert comes back empty:

```ts
throw new NoRecordFoundError('Post', 500);
```

| Argument | Type     | Default | Description                              |
| -------- | -------- | ------- | ---------------------------------------- |
| `entity` | `string` | —       | Name of the record type (e.g. `'Post'`) |
| `code`   | `number` | `404`   | HTTP status code override                |

### `TooManyRecordsFoundError`

A query returned more rows than expected. Always `500` — this indicates a data integrity problem.

```ts
import { TooManyRecordsFoundError } from '@kad-products/shed/errors';

throw new TooManyRecordsFoundError('Post', rows.length, 1);
// message: "Expected 1 Post record(s), but found 3"
// code: 500
```

| Argument   | Type     | Description             |
| ---------- | -------- | ----------------------- |
| `entity`   | `string` | Name of the record type |
| `actual`   | `number` | Number of rows returned |
| `expected` | `number` | Number of rows expected |

### `InvalidUUIDError`

A value that should be a UUID failed validation — typically caught before hitting the database. Always `400`.

```ts
import { InvalidUUIDError } from '@kad-products/shed/errors';

if (!validateUuid(id)) {
	throw new InvalidUUIDError(id, 'Post');
}
// message: 'The value "abc" is not a valid ID for a Post'
// code: 400
```

| Argument | Type     | Description                             |
| -------- | -------- | --------------------------------------- |
| `value`  | `string` | The invalid value that was provided     |
| `entity` | `string` | Name of the record type being looked up |

### `SingleInstanceError`

A constraint that allows only one active record was violated. Always `409 Conflict`.

```ts
import { SingleInstanceError } from '@kad-products/shed/errors';

throw new SingleInstanceError('Only one active game is allowed per user');
// message: "Only one active game is allowed per user"
// code: 409
```

| Argument  | Type     | Description                           |
| --------- | -------- | ------------------------------------- |
| `message` | `string` | Description of the constraint violation |

### `RepositoryOperationError`

A repository operation failed for a reason that isn't more specifically typed. Always `500`. Use this to wrap errors at the repository boundary so callers receive a typed `RepositoryError` rather than a raw error.

```ts
import { RepositoryOperationError } from '@kad-products/shed/errors';

try {
	const result = await someRepositoryOperation();
	// ...
} catch (err) {
	throw new RepositoryOperationError('fetch post by slug', err);
}
// message: "Repository operation failed: fetch post by slug"
// code: 500
// cause: the original error
```

| Argument      | Type      | Description                                    |
| ------------- | --------- | ---------------------------------------------- |
| `description` | `string`  | Short description of the operation that failed |
| `cause`       | `unknown` | Underlying error, attached as `err.cause`      |

### `DatabaseOperationError`

A D1 or Drizzle operation failed unexpectedly. Always `500`. Use this in database repository functions to wrap low-level driver errors.

```ts
import { DatabaseOperationError } from '@kad-products/shed/errors';

try {
	const rows = await db.select().from(posts).where(eq(posts.id, id));
	// ...
} catch (err) {
	throw new DatabaseOperationError('select post by id', err);
}
// message: "Database operation failed: select post by id"
// code: 500
// cause: the original driver error
```

| Argument      | Type      | Description                                    |
| ------------- | --------- | ---------------------------------------------- |
| `description` | `string`  | Short description of the operation that failed |
| `cause`       | `unknown` | Underlying error, attached as `err.cause`      |

## `StepError`

For Cloudflare Workflow steps. Separates the message you show users from the detail you log internally, and signals whether the step should be retried.

```ts
import { StepError } from '@kad-products/shed/errors';

throw new StepError(
	503,
	'Service temporarily unavailable',
	`External API returned 429 after 3 retries: ${url}`,
	true, // retryable
);
```

| Argument        | Type      | Default | Description                                         |
| --------------- | --------- | ------- | --------------------------------------------------- |
| `code`          | `number`  | —       | HTTP status code                                    |
| `publicMessage` | `string`  | —       | Safe message for end users                          |
| `devMessage`    | `string`  | —       | Full detail for logs and developers (`err.message`) |
| `retryable`     | `boolean` | `false` | Whether the Workflow step should be retried         |
| `cause`         | `unknown` | —       | Underlying error, attached as `err.cause`           |

## Catching errors

All three classes carry a `code` property, so a single catch block can determine the right HTTP status without inspecting the message string:

```ts
import { AccessError, RepositoryError } from '@kad-products/shed/errors';

try {
	const post = await getPostById(id, logger);
	return Response.json({ data: post });
} catch (err) {
	if (err instanceof AccessError) {
		return Response.json({ errors: [err.message] }, { status: err.code });
	}
	if (err instanceof RepositoryError && err.code < 500) {
		return Response.json({ errors: [err.message] }, { status: err.code });
	}
	// unexpected error — log it, return a safe message
	logger.error('Unexpected error fetching post', { err });
	return Response.json({ errors: ['Failed to fetch post'] }, { status: 500 });
}
```

The `RepositoryError` check gates on `code < 500` so that `TooManyRecordsFoundError` and other data-integrity errors fall through to the unexpected-error branch rather than surfacing internal messages to callers.
