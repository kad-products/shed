import { constantCase } from 'change-case';
import { AccessError, RepositoryError, StepError } from '../errors';

export type Outcome = {
	severity: 'error' | 'warn';
	message: string;
	field?: string;
	code?: string;
	retryable?: boolean;
	recovering?: boolean;
	diagnostics?: Record<string, unknown>;
};

export type ActionState<T> = { data: T; outcomes?: Outcome[] } | { outcomes: Outcome[] };

type ZodIssue = { path: Array<string | number>; message: string };

function isZodLikeError(err: unknown): err is { issues: ZodIssue[] } {
	return typeof err === 'object' && err !== null && 'issues' in err && Array.isArray((err as Record<string, unknown>).issues);
}

function buildDiagnostics(err: unknown): Record<string, unknown> {
	if (err instanceof Error) {
		const chain: string[] = [err.message];
		let cause: unknown = err.cause;
		while (cause instanceof Error) {
			chain.push(cause.message);
			cause = cause.cause;
		}
		if (cause !== undefined) chain.push(String(cause));
		return { type: err.constructor.name, chain };
	}
	return { raw: String(err) };
}

export function outcomesFromError(err: unknown, fallbackMessage: string, verboseErrors: boolean): Outcome[] {
	if (isZodLikeError(err)) {
		return err.issues.map(issue => ({
			severity: 'error' as const,
			message: issue.message,
			...(issue.path.length > 0 ? { field: issue.path.map(String).join('.') } : {}),
			code: 'VALIDATION',
		}));
	}
	if (err instanceof AccessError) {
		return [{ severity: 'error', message: err.message, code: 'ACCESS_DENIED' }];
	}
	if (err instanceof StepError) {
		return [
			{
				severity: 'error',
				message: verboseErrors ? err.devMessage : err.publicMessage,
				code: 'STEP_ERROR',
				retryable: err.retryable,
			},
		];
	}
	if (err instanceof RepositoryError && err.code < 500) {
		return [{ severity: 'error', message: err.message, code: constantCase(err.name) }];
	}

	const outcome: Outcome = {
		severity: 'error',
		message: fallbackMessage,
		code: 'INTERNAL_ERROR',
		...(verboseErrors ? { diagnostics: buildDiagnostics(err) } : {}),
	};
	return [outcome];
}

export function actionSuccess<T>(data: T): ActionState<T> {
	return { data };
}

export function actionPartial<T>(data: T, outcomes: Outcome[]): ActionState<T> {
	return { data, outcomes };
}

export function actionFailure<T>(outcomes: Outcome[]): ActionState<T>;
export function actionFailure<T>(err: unknown, fallbackMessage: string, verboseErrors: boolean): ActionState<T>;
export function actionFailure<T>(
	outcomesOrErr: Outcome[] | unknown,
	fallbackMessage?: string,
	verboseErrors?: boolean,
): ActionState<T> {
	if (Array.isArray(outcomesOrErr)) {
		return { outcomes: outcomesOrErr as Outcome[] };
	}
	// fallbackMessage and verboseErrors are always provided via the declared overloads
	return { outcomes: outcomesFromError(outcomesOrErr, fallbackMessage as string, verboseErrors as boolean) };
}

export function apiSuccess<T>(data: T, status = 200): Response {
	return Response.json({ data }, { status });
}

export function apiPartial<T>(data: T, outcomes: Outcome[], status = 200): Response {
	return Response.json({ data, outcomes }, { status });
}

export function apiFailure(err: unknown, fallbackMessage: string, verboseErrors: boolean): Response {
	const outcomes = outcomesFromError(err, fallbackMessage, verboseErrors);

	let status = 500;
	if (isZodLikeError(err)) {
		status = 400;
	} else if (err instanceof AccessError) {
		status = err.code;
	} else if (err instanceof StepError) {
		status = err.code;
	} else if (err instanceof RepositoryError && err.code < 500) {
		status = err.code;
	}

	return Response.json({ outcomes }, { status });
}

export function toFormErrors<T>(state: ActionState<T>): { form?: string; fields: Record<string, string> } | undefined {
	if ('data' in state) return undefined;

	const errorOutcomes = state.outcomes.filter(o => o.severity === 'error');
	if (errorOutcomes.length === 0) return undefined;

	const formErrors = errorOutcomes.filter(o => o.field == null).map(o => o.message);
	const fieldErrors = errorOutcomes
		.filter((o): o is typeof o & { field: string } => o.field != null)
		.reduce<Record<string, string>>((acc, o) => {
			acc[o.field] = acc[o.field] ? `${acc[o.field]}, ${o.message}` : o.message;
			return acc;
		}, {});

	return {
		...(formErrors.length > 0 ? { form: formErrors.join(', ') } : {}),
		fields: fieldErrors,
	};
}
