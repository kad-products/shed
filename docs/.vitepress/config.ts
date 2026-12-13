import { defineConfig } from 'vitepress';

export default defineConfig({
	title: 'Shed',
	description: 'Shared utilities for RedwoodSDK apps',
	base: '/shed/',
	themeConfig: {
		nav: [
			{ text: 'Home', link: '/' },
			{ text: 'Guides', link: '/guides/' },
			{ text: 'API Reference', link: '/api/' },
		],
		sidebar: {
			'/guides/': [
				{
					text: 'Guides',
					items: [
						{ text: 'Error Classes', link: '/guides/errors' },
						{ text: 'Logging', link: '/guides/logging' },
						{ text: 'Encryption', link: '/guides/crypto' },
						{ text: 'Middleware', link: '/guides/middleware' },
						{ text: 'Responses', link: '/guides/response' },
					],
				},
			],
			'/api/': [
				{
					text: 'API Reference',
					items: [
						{ text: 'Overview', link: '/api/' },
						{ text: 'crypto', link: '/api/crypto' },
						{ text: 'errors', link: '/api/errors' },
						{ text: 'logger', link: '/api/logger' },
						{ text: 'middleware', link: '/api/middleware' },
						{ text: 'response', link: '/api/response' },
						{ text: 'utils', link: '/api/utils' },
					],
				},
			],
		},
		socialLinks: [{ icon: 'github', link: 'https://github.com/kad-products/shed' }],
	},
});
