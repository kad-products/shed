import { createRequestLogger } from '../logger/create-request-logger';
import type { Logger } from '../logger/types';

export function createLoggerMiddleware(isDev: boolean) {
	return ({ request, ctx }: { request: Request; ctx: object }): void => {
		(ctx as { logger: Logger }).logger = createRequestLogger(request, isDev);
	};
}
