import type { JSX } from 'react';
import { AccessError } from '../errors';
import RootErrorHandler from './RootErrorHandler';

export { RootErrorHandler };

export function handlePageError(error: unknown, { request }: { request: Request }): Response | JSX.Element {
	// Response throws are control flow (redirects, etc.) — pass them through untouched
	if (error instanceof Response) {
		return error;
	}

	const isActionRequest = new URL(request.url).searchParams.has('__rsc_action_id');

	if (isActionRequest) {
		const message = error instanceof Error ? error.message : 'An unexpected error occurred';
		const code = error instanceof AccessError ? error.code : 500;
		return Response.json({ success: false, code, errors: { _form: [message] } }, { status: code });
	}

	return <RootErrorHandler error={error} />;
}
