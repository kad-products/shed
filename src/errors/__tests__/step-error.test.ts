import { describe, expect, it } from 'vitest';
import { StepError } from '../step-error';

describe('StepError', () => {
	const base = new StepError(500, 'Something went wrong', 'Internal: db connection lost');

	it('is an instance of Error', () => {
		expect(base).toBeInstanceOf(Error);
	});

	it('has name StepError', () => {
		expect(base.name).toBe('StepError');
	});

	it('stores code on the instance', () => {
		expect(base.code).toBe(500);
	});

	it('stores publicMessage on the instance', () => {
		expect(base.publicMessage).toBe('Something went wrong');
	});

	it('stores devMessage on the instance', () => {
		expect(base.devMessage).toBe('Internal: db connection lost');
	});

	it('sets message to devMessage', () => {
		expect(base.message).toBe('Internal: db connection lost');
	});

	it('defaults retryable to false', () => {
		expect(base.retryable).toBe(false);
	});

	it('stores retryable when explicitly set to true', () => {
		const err = new StepError(503, 'Try again', 'Upstream timeout', true);
		expect(err.retryable).toBe(true);
	});

	it('stores cause when provided', () => {
		const cause = new Error('original');
		const err = new StepError(500, 'Oops', 'details', false, cause);
		expect(err.cause).toBe(cause);
	});

	it('has no cause when omitted', () => {
		expect(base.cause).toBeUndefined();
	});
});
