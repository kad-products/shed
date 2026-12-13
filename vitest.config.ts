import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		environment: 'node',
		coverage: {
			provider: 'v8',
			reporter: ['text', 'json'],
			include: ['src/**/*.ts'],
			exclude: ['src/**/__tests__/**', 'src/**/types.ts'],
			thresholds: {
				branches: 30,
				lines: 30,
				'src/crypto/**': {
					branches: 100,
				},
				'src/errors/**': {
					branches: 100,
				},
				'src/logger/**': {
					branches: 75,
				},
				'src/middleware/**': {
					branches: 100,
				},
				'src/response/**': {
					branches: 100,
				},
				'src/utils/**': {
					branches: 100,
				},
			},
		},
	},
});
