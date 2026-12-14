export default {
	tags: ['-lintignore', '-knipTestExport'],
	ignoreDependencies: ['cloudflare'],
	ignoreExportsUsedInFile: true,
	ignoreFiles: ['release.config.js', 'docs/.vitepress/config.ts'],
};
