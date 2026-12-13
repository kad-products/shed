import type { MessageBatch } from '@cloudflare/workers-types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StepError } from '../../errors';
import { createDoLogger } from '../create-do-logger';
import { createNoopLogger } from '../create-noop-logger';
import { createQueueLogger } from '../create-queue-logger';
import { createRequestLogger } from '../create-request-logger';

describe('Logger', () => {
	let consoleSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
	});

	afterEach(() => {
		consoleSpy.mockRestore();
	});

	function lastJsonOutput(): Record<string, unknown> {
		const raw = consoleSpy.mock.calls.at(-1)?.[0];
		if (typeof raw !== 'string') throw new Error('No log output');
		return JSON.parse(raw) as Record<string, unknown>;
	}

	// Helpers that produce a production-mode (JSON) logger with an explicit level.
	function prodLogger(level = 'debug') {
		return createRequestLogger(new Request('https://example.com/'), false, level as 'debug' | 'info' | 'warn' | 'error');
	}

	describe('createRequestLogger', () => {
		it('uses cf-ray header as correlationId', () => {
			const request = new Request('https://example.com/recipes', { headers: { 'cf-ray': 'ray-abc123' } });
			const logger = createRequestLogger(request, false, 'debug');
			logger.info('test');
			expect(lastJsonOutput().correlationId).toBe('ray-abc123');
		});

		it('falls back to a UUID when cf-ray header is absent', () => {
			const request = new Request('https://example.com/recipes');
			const logger = createRequestLogger(request, false, 'debug');
			logger.info('test');
			const { correlationId } = lastJsonOutput();
			expect(typeof correlationId).toBe('string');
			expect((correlationId as string).length).toBeGreaterThan(0);
		});

		it('includes the request path', () => {
			const request = new Request('https://example.com/recipes/123');
			const logger = createRequestLogger(request, false, 'debug');
			logger.info('test');
			expect(lastJsonOutput().path).toBe('/recipes/123');
		});

		it('outputs valid JSON with level, message, and timestamp', () => {
			const logger = prodLogger();
			logger.warn('something happened');
			const entry = lastJsonOutput();
			expect(entry.level).toBe('warn');
			expect(entry.message).toBe('something happened');
			expect(typeof entry.timestamp).toBe('string');
		});
	});

	describe('createDoLogger', () => {
		it('includes classContext fields in every entry', () => {
			const logger = createDoLogger({ do: 'MyDO', instanceId: 'do-123' }, false, 'debug');
			logger.info('do log');
			const entry = lastJsonOutput();
			expect(entry.do).toBe('MyDO');
			expect(entry.instanceId).toBe('do-123');
		});
	});

	describe('createQueueLogger', () => {
		it('includes queue name from the batch', () => {
			const batch = { queue: 'my-queue' } as MessageBatch;
			const logger = createQueueLogger(batch, {}, false, 'debug');
			logger.info('queue log');
			expect(lastJsonOutput().queue).toBe('my-queue');
		});

		it('includes additionalContext fields', () => {
			const batch = { queue: 'my-queue' } as MessageBatch;
			const logger = createQueueLogger(batch, { region: 'us-east' }, false, 'debug');
			logger.info('queue log');
			const entry = lastJsonOutput();
			expect(entry.queue).toBe('my-queue');
			expect(entry.region).toBe('us-east');
		});
	});

	describe('createNoopLogger', () => {
		it('does not emit any output', () => {
			const logger = createNoopLogger();
			logger.debug('x');
			logger.info('x');
			logger.warn('x');
			logger.error('x');
			expect(consoleSpy).not.toHaveBeenCalled();
		});

		it('child also produces no output', () => {
			createNoopLogger().child({ task: 'x' }).info('silent');
			expect(consoleSpy).not.toHaveBeenCalled();
		});
	});

	describe('level filtering', () => {
		it('logs messages at or above the configured level', () => {
			const logger = createRequestLogger(new Request('https://example.com/'), false, 'warn');
			logger.warn('this should log');
			logger.error('this should also log');
			expect(consoleSpy.mock.calls).toHaveLength(2);
		});

		it('suppresses messages below the configured level', () => {
			const logger = createRequestLogger(new Request('https://example.com/'), false, 'warn');
			logger.debug('filtered out');
			logger.info('also filtered out');
			expect(consoleSpy.mock.calls).toHaveLength(0);
		});

		it('falls back to info when no level is provided', () => {
			const logger = createRequestLogger(new Request('https://example.com/'), false);
			logger.debug('suppressed');
			logger.info('logged');
			expect(consoleSpy.mock.calls).toHaveLength(1);
			expect(lastJsonOutput().level).toBe('info');
		});
	});

	describe('child logger', () => {
		it('inherits parent bindings', () => {
			const request = new Request('https://example.com/recipes', { headers: { 'cf-ray': 'ray-123' } });
			const logger = createRequestLogger(request, false, 'debug');
			const child = logger.child({ userId: 'user-abc' });
			child.info('child log');
			const entry = lastJsonOutput();
			expect(entry.correlationId).toBe('ray-123');
			expect(entry.userId).toBe('user-abc');
		});

		it('adds its own bindings without affecting the parent', () => {
			const logger = prodLogger();
			const child = logger.child({ task: 'scrape' });
			logger.info('parent log');
			child.info('child log');
			const calls = consoleSpy.mock.calls.map(([raw]: [unknown]) => JSON.parse(raw as string) as Record<string, unknown>);
			expect(calls[0].task).toBeUndefined();
			expect(calls[1].task).toBe('scrape');
		});

		it('applies task-level override from taskOverrides param', () => {
			const request = new Request('https://example.com/');
			const logger = createRequestLogger(request, false, 'info', 'passkey-validation:debug');
			const child = logger.child({ task: 'passkey-validation' });
			child.debug('verbose passkey log');
			expect(consoleSpy.mock.calls).toHaveLength(1);
			expect(lastJsonOutput().task).toBe('passkey-validation');
		});

		it('parses multiple task overrides from a comma-separated string', () => {
			const request = new Request('https://example.com/');
			const logger = createRequestLogger(request, false, 'info', 'passkey-validation:debug,recipe-scrape:warn');
			logger.child({ task: 'passkey-validation' }).debug('should appear');
			logger.child({ task: 'recipe-scrape' }).info('should be suppressed');
			expect(consoleSpy.mock.calls).toHaveLength(1);
		});

		it('respects an explicit levelOverride argument', () => {
			const logger = createRequestLogger(new Request('https://example.com/'), false, 'info');
			const child = logger.child({ task: 'verbose-task' }, 'debug');
			child.debug('debug via override');
			expect(consoleSpy.mock.calls).toHaveLength(1);
		});
	});

	describe('dev mode output', () => {
		it('does not emit JSON in dev mode', () => {
			const logger = createRequestLogger(new Request('https://example.com/'), true, 'debug');
			logger.info('hello');
			const raw = consoleSpy.mock.calls[0]?.[0];
			expect(() => JSON.parse(raw as string)).toThrow();
		});

		it('includes the message in dev output', () => {
			const logger = createRequestLogger(new Request('https://example.com/'), true, 'debug');
			logger.info('dev message here');
			const output = consoleSpy.mock.calls.map(([v]: [unknown]) => String(v)).join('\n');
			expect(output).toContain('dev message here');
		});
	});

	describe('redaction', () => {
		it('replaces top-level sensitive keys in meta with [Redacted]', () => {
			const logger = prodLogger();
			logger.info('auth attempt', { password: 'hunter2', userId: 'u-123' });
			const entry = lastJsonOutput();
			expect(entry.password).toBe('[Redacted]');
			expect(entry.userId).toBe('u-123');
		});

		it('redacts nested sensitive keys inside objects', () => {
			const logger = prodLogger();
			logger.info('credential stored', { credential: { publicKey: new Uint8Array([1, 2, 3]), id: 'cred-abc' } });
			const credential = lastJsonOutput().credential as Record<string, unknown>;
			expect(credential.publicKey).toBe('[Redacted]');
			expect(credential.id).toBe('cred-abc');
		});

		it('redacts keys containing password, secret, token, or key as substrings', () => {
			const logger = prodLogger();
			logger.info('multi-redact', {
				password: 'pw',
				passwordHash: 'hash',
				secret: 'sec',
				clientSecret: 'cs',
				token: 'tok',
				accessToken: 'at',
				key: 'k',
				publicKey: 'pk',
				apiKey: 'ak',
			});
			const entry = lastJsonOutput();
			for (const field of [
				'password',
				'passwordHash',
				'secret',
				'clientSecret',
				'token',
				'accessToken',
				'key',
				'publicKey',
				'apiKey',
			]) {
				expect(entry[field], `expected ${field} to be redacted`).toBe('[Redacted]');
			}
		});

		it('redacts sensitive keys inside a serialized error', () => {
			const logger = prodLogger();
			const err = Object.assign(new Error('credential error'), { publicKey: Buffer.from([1, 2, 3]) });
			logger.error('passkey failed', { error: err });
			const serializedError = lastJsonOutput().error as Record<string, unknown>;
			expect(serializedError.publicKey).toBe('[Redacted]');
			expect(serializedError.message).toBe('credential error');
		});

		it('leaves non-sensitive keys unchanged', () => {
			const logger = prodLogger();
			logger.info('safe log', { recipeId: 'r-123', publicMessage: 'hello', tags: ['pasta'] });
			const entry = lastJsonOutput();
			expect(entry.recipeId).toBe('r-123');
			expect(entry.publicMessage).toBe('hello');
			expect(entry.tags).toEqual(['pasta']);
		});
	});

	describe('meta serialization', () => {
		it('merges meta fields into the log entry', () => {
			const logger = prodLogger();
			logger.info('test', { recipeId: 'r-123', count: 5 });
			const entry = lastJsonOutput();
			expect(entry.recipeId).toBe('r-123');
			expect(entry.count).toBe(5);
		});

		it('serializes Error instances in meta to { message, stack }', () => {
			const logger = prodLogger();
			logger.error('operation failed', { error: new Error('something broke') });
			const serializedError = lastJsonOutput().error as { message: string; stack: string };
			expect(serializedError.message).toBe('something broke');
			expect(typeof serializedError.stack).toBe('string');
		});

		it('includes error fields beyond message and stack', () => {
			const logger = prodLogger();
			const err = new StepError(400, 'Bad request', 'Invalid JSON body', false);
			logger.error('step failed', { error: err });
			const serializedError = lastJsonOutput().error as Record<string, unknown>;
			expect(serializedError.message).toBe('Invalid JSON body');
			expect(serializedError.code).toBe(400);
			expect(serializedError.publicMessage).toBe('Bad request');
			expect(serializedError.retryable).toBe(false);
		});

		it('serializes nested error cause chains', () => {
			const logger = prodLogger();
			const cause = new Error('root cause');
			const err = new Error('outer', { cause });
			logger.error('failed', { error: err });
			const serialized = lastJsonOutput().error as Record<string, unknown>;
			expect((serialized.cause as Record<string, unknown>).message).toBe('root cause');
		});
	});
});
