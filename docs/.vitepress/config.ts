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
					items: [{ text: 'Error Classes', link: '/guides/errors' }],
				},
			],
			'/api/': [
				{
					text: 'API Reference',
					items: [
						{ text: 'Overview', link: '/api/' },
						{ text: 'errors', link: '/api/globals' },
					],
				},
			],
		},
		socialLinks: [{ icon: 'github', link: 'https://github.com/kad-products/shed' }],
	},
});
