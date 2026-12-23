import { DurableObject } from 'cloudflare:workers';
import type { BrowserSessionEnv, Session } from './types';

type AnySession = Session<Record<string, unknown>>;

export class BrowserSessionDurableObject extends DurableObject {
	private session: AnySession | undefined = undefined;
	constructor(state: DurableObjectState, env: Cloudflare.Env) {
		super(state, env);
		this.session = undefined;
	}

	private get typedEnv(): BrowserSessionEnv {
		return this.env as unknown as BrowserSessionEnv;
	}

	// seems a little silly but this makes testing much easier
	protected now(): number {
		return Date.now();
	}

	async getSession(): Promise<AnySession> {
		if (this.session) {
			// Update lastAccessedAt even for cached sessions
			this.session.lastAccessedAt = this.now();
			await this.ctx.storage.put<AnySession>('session', this.session);
			return this.session;
		}

		const session = await this.ctx.storage.get<AnySession>('session');

		if (!session) {
			throw new Error(`Invalid session`);
		}

		if (session.lastAccessedAt + this.typedEnv.SESSION_TIMEOUT_SECONDS * 1000 < this.now()) {
			throw new Error(`Session expired`);
		}

		// Update lastAccessedAt on read
		session.lastAccessedAt = this.now();
		await this.ctx.storage.put<AnySession>('session', session);
		this.session = session;
		return session;
	}

	async saveSession(unsignedSessionId: string, sessionData: Partial<AnySession>): Promise<AnySession> {
		const now = this.now();
		const updatedSession: AnySession = {
			sessionId: unsignedSessionId,
			...sessionData,
			lastAccessedAt: now,
		};
		await this.ctx.storage.put<AnySession>('session', updatedSession);
		this.session = updatedSession;
		return updatedSession;
	}

	async revokeSession(): Promise<AnySession | undefined> {
		const toBeRevokedSession = await this.ctx.storage.get<AnySession>('session');
		await this.ctx.storage.delete('session');
		this.session = undefined;
		return toBeRevokedSession;
	}
}
