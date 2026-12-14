export abstract class RepositoryError extends Error {
	public abstract readonly code: number;

	constructor(message: string, cause?: unknown) {
		super(message, { cause });
		this.name = 'RepositoryError';
	}
}

export class NoRecordFoundError extends RepositoryError {
	public readonly code: number;

	constructor(entity: string, code = 404) {
		super(`${entity} not found`);
		this.name = 'NoRecordFoundError';
		this.code = code;
	}
}

export class TooManyRecordsFoundError extends RepositoryError {
	public readonly code = 500;

	constructor(entity: string, actual: number, expected: number) {
		super(`Expected ${expected} ${entity} record(s), but found ${actual}`);
		this.name = 'TooManyRecordsFoundError';
	}
}

export class InvalidUUIDError extends RepositoryError {
	public readonly code = 400;

	constructor(value: string, entity: string) {
		super(`The value "${value}" is not a valid ID for a ${entity}`);
		this.name = 'InvalidUUIDError';
	}
}

export class SingleInstanceError extends RepositoryError {
	public readonly code = 409;

	constructor(message: string) {
		super(message);
		this.name = 'SingleInstanceError';
	}
}

export class RepositoryOperationError extends RepositoryError {
	public readonly code = 500;

	constructor(description: string, cause?: unknown) {
		super(`Repository operation failed: ${description}`, cause);
		this.name = 'RepositoryOperationError';
	}
}

export class DatabaseOperationError extends RepositoryError {
	public readonly code = 500;

	constructor(description: string, cause?: unknown) {
		super(`Database operation failed: ${description}`, cause);
		this.name = 'DatabaseOperationError';
	}
}
