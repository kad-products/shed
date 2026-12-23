import type { BrowserSessionDurableObject } from './durable-object';

export interface BrowserSessionEnv {
	DO_BROWSER_SESSION: DurableObjectNamespace<BrowserSessionDurableObject>;
	BROWSER_SESSION_SIGNING_KEY: string;
	SESSION_ID_COOKIE_KEY: string;
	SESSION_TIMEOUT_SECONDS: number;
}

export type Session<TExtra extends Record<string, unknown> = Record<never, never>> = {
	sessionId: string;
	userId?: string | null;
	lastAccessedAt: number;
} & TExtra;
