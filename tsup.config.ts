import { defineConfig } from 'tsup';

export default defineConfig({
	entry: {
		'browser-sessions': 'src/browser-sessions/index.ts',
		crypto: 'src/crypto/index.ts',
		errors: 'src/errors/index.ts',
		logger: 'src/logger/index.ts',
		middleware: 'src/middleware/index.ts',
		response: 'src/response/index.ts',
		utils: 'src/utils/index.ts',
		'logger-client': 'src/logger/client.ts',
		'worker-error': 'src/worker-error/index.tsx',
	},
	format: ['esm'],
	dts: true,
	clean: true,
	sourcemap: true,
	external: ['cloudflare:workers'],
});
