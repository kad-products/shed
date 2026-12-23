import { describe, expect, it } from 'vitest';
import { AccessError } from '../../errors/access-error';
import { InvalidUUIDError, NoRecordFoundError, TooManyRecordsFoundError } from '../../errors/repository-error';
import { StepError } from '../../errors/step-error';
import {
	actionFailure,
	actionPartial,
	actionSuccess,
	apiFailure,
	apiPartial,
	apiSuccess,
	outcomesFromError,
	toFormErrors,
} from '../index';

describe('apiSuccess', () => {
	it('returns 200 with data shape by default', async () => {
		const res = apiSuccess({ id: 1 });
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ data: { id: 1 } });
	});

	it('respects a custom status', async () => {
		const res = apiSuccess({}, 201);
		expect(res.status).toBe(201);
	});
});

describe('apiPartial', () => {
	it('returns 200 with data and outcomes', async () => {
		const outcomes = [{ severity: 'warn' as const, message: 'Sync delayed' }];
		const res = apiPartial({ id: 1 }, outcomes);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ data: { id: 1 }, outcomes });
	});

	it('respects a custom status', async () => {
		const res = apiPartial({}, [], 202);
		expect(res.status).toBe(202);
	});
});

describe('apiFailure', () => {
	describe('ZodError-like errors', () => {
		function makeZodError(issues: Array<{ path: Array<string | number>; message: string }>): unknown {
			return Object.assign(new Error('Validation error'), { issues });
		}

		it('returns 400 with field outcomes', async () => {
			const err = makeZodError([
				{ path: ['name'], message: 'Name is required' },
				{ path: ['slug'], message: 'Slug is required' },
			]);
			const res = apiFailure(err, 'fallback', false);
			expect(res.status).toBe(400);
			const body = (await res.json()) as { outcomes: unknown[] };
			expect(body.outcomes).toHaveLength(2);
		});

		it('maps field path to outcome field', async () => {
			const err = makeZodError([{ path: ['name'], message: 'Name is required' }]);
			const res = apiFailure(err, 'fallback', false);
			const body = (await res.json()) as { outcomes: Array<{ field: string; code: string }> };
			expect(body.outcomes[0].field).toBe('name');
			expect(body.outcomes[0].code).toBe('VALIDATION');
		});

		it('maps root-level issues to outcomes without a field', async () => {
			const err = makeZodError([{ path: [], message: 'At least one field is required' }]);
			const res = apiFailure(err, 'fallback', false);
			const body = (await res.json()) as { outcomes: Array<{ field?: string; message: string }> };
			expect(body.outcomes[0].field).toBeUndefined();
			expect(body.outcomes[0].message).toBe('At least one field is required');
		});

		it('joins nested path segments with dots', async () => {
			const err = makeZodError([{ path: ['address', 'street'], message: 'Street is required' }]);
			const res = apiFailure(err, 'fallback', false);
			const body = (await res.json()) as { outcomes: Array<{ field: string }> };
			expect(body.outcomes[0].field).toBe('address.street');
		});

		it('returns 400 regardless of verboseErrors flag', async () => {
			const err = makeZodError([{ path: ['label'], message: 'Label is required' }]);
			const res = apiFailure(err, 'fallback', true);
			expect(res.status).toBe(400);
		});
	});

	describe('typed errors', () => {
		it('uses AccessError code and message', async () => {
			const err = new AccessError(403, 'Forbidden');
			const res = apiFailure(err, 'fallback', false);
			expect(res.status).toBe(403);
			const body = (await res.json()) as { outcomes: Array<{ message: string; code: string }> };
			expect(body.outcomes[0].message).toBe('Forbidden');
			expect(body.outcomes[0].code).toBe('ACCESS_DENIED');
		});

		it('uses RepositoryError code for < 500 errors', async () => {
			const err = new NoRecordFoundError('Post');
			const res = apiFailure(err, 'fallback', false);
			expect(res.status).toBe(404);
			const body = (await res.json()) as { outcomes: Array<{ message: string }> };
			expect(body.outcomes[0].message).toBe('Post not found');
		});

		it('uses StepError code and public message when not verbose', async () => {
			const err = new StepError(422, 'Invalid state', 'dev detail here', false);
			const res = apiFailure(err, 'fallback', false);
			expect(res.status).toBe(422);
			const body = (await res.json()) as { outcomes: Array<{ message: string; code: string }> };
			expect(body.outcomes[0].message).toBe('Invalid state');
			expect(body.outcomes[0].code).toBe('STEP_ERROR');
		});

		it('uses StepError dev message when verbose', async () => {
			const err = new StepError(422, 'Invalid state', 'dev detail here', false);
			const res = apiFailure(err, 'fallback', true);
			const body = (await res.json()) as { outcomes: Array<{ message: string }> };
			expect(body.outcomes[0].message).toBe('dev detail here');
		});

		it('falls through to 500 for RepositoryError with code >= 500', async () => {
			const err = new TooManyRecordsFoundError('Post', 2, 1);
			const res = apiFailure(err, 'fallback message', false);
			expect(res.status).toBe(500);
			const body = (await res.json()) as { outcomes: Array<{ message: string; code: string }> };
			expect(body.outcomes[0].message).toBe('fallback message');
			expect(body.outcomes[0].code).toBe('INTERNAL_ERROR');
		});
	});

	describe('verboseErrors: false', () => {
		it('returns 500 with fallback message', async () => {
			const res = apiFailure(new Error('internal detail'), 'Something went wrong', false);
			expect(res.status).toBe(500);
			const body = (await res.json()) as { outcomes: Array<{ message: string }> };
			expect(body.outcomes[0].message).toBe('Something went wrong');
		});
	});

	describe('verboseErrors: true', () => {
		it('includes diagnostics with the error chain', async () => {
			const cause = new Error('root cause');
			const err = new Error('outer error', { cause });
			const res = apiFailure(err, 'fallback', true);
			const body = (await res.json()) as { outcomes: Array<{ diagnostics: { chain: string[] } }> };
			expect(body.outcomes[0].diagnostics.chain).toEqual(['outer error', 'root cause']);
		});

		it('includes non-Error leaf causes in the diagnostics chain', async () => {
			const err = new Error('outer', { cause: 'raw string cause' });
			const res = apiFailure(err, 'fallback', true);
			const body = (await res.json()) as { outcomes: Array<{ diagnostics: { chain: string[] } }> };
			expect(body.outcomes[0].diagnostics.chain).toEqual(['outer', 'raw string cause']);
		});

		it('handles non-Error values', async () => {
			const res = apiFailure('string error', 'fallback', true);
			expect(res.status).toBe(500);
			const body = (await res.json()) as { outcomes: Array<{ diagnostics: { raw: string } }> };
			expect(body.outcomes[0].diagnostics.raw).toBe('string error');
		});
	});
});

describe('outcomesFromError', () => {
	it('converts Zod-like errors to per-field outcomes', () => {
		const err = Object.assign(new Error('Validation'), {
			issues: [
				{ path: ['email'], message: 'Required' },
				{ path: ['name'], message: 'Too short' },
			],
		});
		const outcomes = outcomesFromError(err, 'fallback', false);
		expect(outcomes).toHaveLength(2);
		expect(outcomes[0]).toMatchObject({ severity: 'error', field: 'email', code: 'VALIDATION' });
		expect(outcomes[1]).toMatchObject({ severity: 'error', field: 'name', code: 'VALIDATION' });
	});

	it('converts AccessError to ACCESS_DENIED outcome', () => {
		const outcomes = outcomesFromError(new AccessError(403, 'Forbidden'), 'fallback', false);
		expect(outcomes).toEqual([{ severity: 'error', message: 'Forbidden', code: 'ACCESS_DENIED' }]);
	});

	it('converts StepError to STEP_ERROR outcome with public message when not verbose', () => {
		const err = new StepError(500, 'Public message', 'Dev detail', true);
		const outcomes = outcomesFromError(err, 'fallback', false);
		expect(outcomes).toEqual([{ severity: 'error', message: 'Public message', code: 'STEP_ERROR', retryable: true }]);
	});

	it('converts StepError to STEP_ERROR outcome with dev message when verbose', () => {
		const err = new StepError(500, 'Public message', 'Dev detail', true);
		const outcomes = outcomesFromError(err, 'fallback', true);
		expect(outcomes[0].message).toBe('Dev detail');
	});

	it('converts RepositoryError < 500 using its name as code', () => {
		const outcomes = outcomesFromError(new NoRecordFoundError('Post'), 'fallback', false);
		expect(outcomes[0].code).toBe('NORECORDFOUNDERROR');
		expect(outcomes[0].message).toBe('Post not found');
	});

	it('falls through to INTERNAL_ERROR for unhandled errors', () => {
		const outcomes = outcomesFromError(new Error('boom'), 'Something went wrong', false);
		expect(outcomes).toEqual([{ severity: 'error', message: 'Something went wrong', code: 'INTERNAL_ERROR' }]);
	});

	it('includes diagnostics for INTERNAL_ERROR when verbose', () => {
		const outcomes = outcomesFromError(new Error('boom'), 'fallback', true);
		expect(outcomes[0].diagnostics).toBeDefined();
	});
});

describe('actionSuccess', () => {
	it('returns data shape', () => {
		expect(actionSuccess({ id: 1 })).toEqual({ data: { id: 1 } });
	});
});

describe('actionPartial', () => {
	it('returns data with outcomes', () => {
		const outcomes = [{ severity: 'warn' as const, message: 'Sync delayed' }];
		expect(actionPartial({ id: 1 }, outcomes)).toEqual({ data: { id: 1 }, outcomes });
	});
});

describe('actionFailure', () => {
	it('accepts a pre-built outcomes array', () => {
		const outcomes = [{ severity: 'error' as const, message: 'Oops' }];
		expect(actionFailure(outcomes)).toEqual({ outcomes });
	});

	it('converts an error via outcomesFromError', () => {
		const result = actionFailure(new Error('boom'), 'Something went wrong', false);
		expect(result).toEqual({ outcomes: [{ severity: 'error', message: 'Something went wrong', code: 'INTERNAL_ERROR' }] });
	});

	it('converts AccessError', () => {
		const result = actionFailure(new AccessError(403, 'Forbidden'), 'fallback', false);
		expect(result).toEqual({ outcomes: [{ severity: 'error', message: 'Forbidden', code: 'ACCESS_DENIED' }] });
	});

	it('converts StepError using public message when not verbose', () => {
		const result = actionFailure(new StepError(422, 'Public msg', 'Dev detail', false), 'fallback', false);
		expect(result).toEqual({ outcomes: [{ severity: 'error', message: 'Public msg', code: 'STEP_ERROR', retryable: false }] });
	});

	it('converts Zod-like errors to per-field outcomes', () => {
		const err = Object.assign(new Error('Validation'), { issues: [{ path: ['email'], message: 'Required' }] });
		const result = actionFailure(err, 'fallback', false);
		if ('data' in result) return;
		expect(result.outcomes[0]).toMatchObject({ field: 'email', code: 'VALIDATION' });
	});

	it('returns verbose diagnostics when verboseErrors is true', () => {
		const result = actionFailure(new Error('internal'), 'fallback', true);
		if ('data' in result) return;
		expect(result.outcomes[0].diagnostics).toBeDefined();
	});
});

describe('toFormErrors', () => {
	it('returns undefined for a success state', () => {
		expect(toFormErrors(actionSuccess({ id: 1 }))).toBeUndefined();
	});

	it('returns undefined for a partial state (data present, only warnings)', () => {
		const state = actionPartial({ id: 1 }, [{ severity: 'warn', message: 'Sync delayed' }]);
		expect(toFormErrors(state)).toBeUndefined();
	});

	it('returns undefined when outcomes contain only warnings (no data)', () => {
		const state = actionFailure<unknown>([{ severity: 'warn', message: 'Non-blocking' }]);
		expect(toFormErrors(state)).toBeUndefined();
	});

	it('maps form-level outcomes to the form key', () => {
		const state = actionFailure<unknown>([{ severity: 'error', message: 'Something went wrong' }]);
		expect(toFormErrors(state)).toMatchObject({ form: 'Something went wrong' });
	});

	it('joins multiple form-level error messages', () => {
		const state = actionFailure<unknown>([
			{ severity: 'error', message: 'First error' },
			{ severity: 'error', message: 'Second error' },
		]);
		expect(toFormErrors(state)).toMatchObject({ form: 'First error, Second error' });
	});

	it('maps field outcomes to field keys', () => {
		const state = actionFailure<unknown>([
			{ severity: 'error', message: 'Email is required', field: 'email' },
			{ severity: 'error', message: 'Name is too short', field: 'name' },
		]);
		expect(toFormErrors(state)).toEqual({
			fields: { email: 'Email is required', name: 'Name is too short' },
		});
	});

	it('joins multiple messages for the same field', () => {
		const state = actionFailure<unknown>([
			{ severity: 'error', message: 'Email is required', field: 'email' },
			{ severity: 'error', message: 'Must be a valid email', field: 'email' },
		]);
		expect(toFormErrors(state)?.fields.email).toBe('Email is required, Must be a valid email');
	});

	it('returns empty fields when only form-level errors exist', () => {
		const state = actionFailure<unknown>([{ severity: 'error', message: 'Oops' }]);
		expect(toFormErrors(state)).toEqual({ form: 'Oops', fields: {} });
	});

	it('handles both form-level and field errors together', () => {
		const state = actionFailure<unknown>([
			{ severity: 'error', message: 'Server error' },
			{ severity: 'error', message: 'Email is taken', field: 'email' },
		]);
		expect(toFormErrors(state)).toEqual({
			form: 'Server error',
			fields: { email: 'Email is taken' },
		});
	});

	it('ignores warnings when mixed with errors', () => {
		const state = actionFailure<unknown>([
			{ severity: 'error', message: 'Hard failure' },
			{ severity: 'warn', message: 'Soft warning' },
		]);
		expect(toFormErrors(state)?.form).toBe('Hard failure');
	});

	it('converts Zod-like errors via actionFailure', () => {
		const err = Object.assign(new Error('Validation'), {
			issues: [
				{ path: ['email'], message: 'Email is required' },
				{ path: [], message: 'At least one field required' },
			],
		});
		const state = actionFailure<unknown>(err, 'fallback', false);
		const formErrors = toFormErrors(state);
		expect(formErrors?.form).toBe('At least one field required');
		expect(formErrors?.fields.email).toBe('Email is required');
	});

	it('omits the form key when there are no form-level errors', () => {
		const state = actionFailure<unknown>([{ severity: 'error', message: 'Email is required', field: 'email' }]);
		expect(toFormErrors(state)).not.toHaveProperty('form');
	});
});
