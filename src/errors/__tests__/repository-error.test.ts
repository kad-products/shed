import { describe, expect, it } from 'vitest';
import {
	DatabaseOperationError,
	InvalidUUIDError,
	NoRecordFoundError,
	RepositoryError,
	RepositoryOperationError,
	SingleInstanceError,
	TooManyRecordsFoundError,
} from '../repository-error';

describe('RepositoryError', () => {
	it('is abstract — subclasses are instances of RepositoryError', () => {
		expect(new NoRecordFoundError('user')).toBeInstanceOf(RepositoryError);
	});

	it('subclasses are also instances of Error', () => {
		expect(new NoRecordFoundError('user')).toBeInstanceOf(Error);
	});
});

describe('NoRecordFoundError', () => {
	it('has name NoRecordFoundError', () => {
		expect(new NoRecordFoundError('user').name).toBe('NoRecordFoundError');
	});

	it('defaults code to 404', () => {
		expect(new NoRecordFoundError('user').code).toBe(404);
	});

	it('allows overriding the code', () => {
		expect(new NoRecordFoundError('user', 410).code).toBe(410);
	});

	it('formats the message with the entity', () => {
		expect(new NoRecordFoundError('user').message).toBe('user not found');
	});
});

describe('TooManyRecordsFoundError', () => {
	it('has name TooManyRecordsFoundError', () => {
		expect(new TooManyRecordsFoundError('user', 2, 1).name).toBe('TooManyRecordsFoundError');
	});

	it('has code 500', () => {
		expect(new TooManyRecordsFoundError('user', 2, 1).code).toBe(500);
	});

	it('formats the message with actual, expected, and entity', () => {
		const err = new TooManyRecordsFoundError('user', 2, 1);
		expect(err.message).toBe('Expected 1 user record(s), but found 2');
	});
});

describe('InvalidUUIDError', () => {
	it('has name InvalidUUIDError', () => {
		expect(new InvalidUUIDError('abc', 'game').name).toBe('InvalidUUIDError');
	});

	it('has code 400', () => {
		expect(new InvalidUUIDError('abc', 'game').code).toBe(400);
	});

	it('formats the message with the value and entity', () => {
		const err = new InvalidUUIDError('not-a-uuid', 'game');
		expect(err.message).toBe('The value "not-a-uuid" is not a valid ID for a game');
	});
});

describe('SingleInstanceError', () => {
	it('has name SingleInstanceError', () => {
		expect(new SingleInstanceError('Only one active game allowed').name).toBe('SingleInstanceError');
	});

	it('has code 409', () => {
		expect(new SingleInstanceError('Only one active game allowed').code).toBe(409);
	});

	it('uses the provided message directly', () => {
		const err = new SingleInstanceError('Only one active game allowed');
		expect(err.message).toBe('Only one active game allowed');
	});
});

describe('RepositoryOperationError', () => {
	it('has name RepositoryOperationError', () => {
		expect(new RepositoryOperationError('query failed').name).toBe('RepositoryOperationError');
	});

	it('has code 500', () => {
		expect(new RepositoryOperationError('query failed').code).toBe(500);
	});

	it('formats the message with the description', () => {
		const err = new RepositoryOperationError('query failed');
		expect(err.message).toBe('Repository operation failed: query failed');
	});

	it('stores cause when provided', () => {
		const cause = new Error('original');
		const err = new RepositoryOperationError('query failed', cause);
		expect(err.cause).toBe(cause);
	});
});

describe('DatabaseOperationError', () => {
	it('has name DatabaseOperationError', () => {
		expect(new DatabaseOperationError('connection lost').name).toBe('DatabaseOperationError');
	});

	it('has code 500', () => {
		expect(new DatabaseOperationError('connection lost').code).toBe(500);
	});

	it('formats the message with the description', () => {
		const err = new DatabaseOperationError('connection lost');
		expect(err.message).toBe('Database operation failed: connection lost');
	});

	it('stores cause when provided', () => {
		const cause = new Error('original');
		const err = new DatabaseOperationError('connection lost', cause);
		expect(err.cause).toBe(cause);
	});
});
