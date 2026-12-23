import { getSessionId } from './get-session-id';
import { setSessionCookie } from './set-session-cookie';
import type { BrowserSessionEnv, Session } from './types';

export async function loadSessionFromRequest<TExtra extends Record<string, unknown> = Record<never, never>>(
	env: BrowserSessionEnv,
	request: Request,
	headers: Headers,
): Promise<Session<TExtra> | null> {
	const unsignedSessionId = await getSessionId(env, request);
	if (!unsignedSessionId) {
		return null;
	}
	const doStub = env.DO_BROWSER_SESSION.getByName(unsignedSessionId);
	try {
		return (await doStub.getSession()) as Session<TExtra>;
	} catch {
		setSessionCookie(env.SESSION_ID_COOKIE_KEY, request.url, '', 0, headers);
		return null;
	}
}
