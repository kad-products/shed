import { env } from 'cloudflare:workers';
import { loadSessionFromRequest } from '../browser-sessions/load-session-from-request';
import type { BrowserSessionEnv, Session } from '../browser-sessions/types';

export async function sessionMiddleware({
	ctx,
	request,
	response,
}: {
	ctx: object;
	request: Request;
	response: { headers: Headers };
}): Promise<void> {
	try {
		(ctx as { session: Session | null }).session = await loadSessionFromRequest(
			env as unknown as BrowserSessionEnv,
			request,
			response.headers,
		);
	} catch {
		(ctx as { session: Session | null }).session = null;
	}
}
