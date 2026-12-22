module.exports = function (eleventyConfig) {
	eleventyConfig.addPassthroughCopy({ 'src/assets': 'assets', 'src/_redirects': '_redirects' })
	// A preview is read-only. Only a production build should expose the live CMS.
	if (!['deploy-preview', 'branch-deploy'].includes(process.env.CONTEXT)) {
		eleventyConfig.addPassthroughCopy({ 'src/admin': 'admin' })
	} else {
		eleventyConfig.ignores.add('src/admin/**')
		eleventyConfig.ignores.add('src/content/pages/trustee-editing.md')
	}
	if (process.env.CONTEXT !== 'deploy-preview') eleventyConfig.ignores.add('src/access-email/**')
	eleventyConfig.addGlobalData('isPreview', ['deploy-preview', 'branch-deploy'].includes(process.env.CONTEXT))
	eleventyConfig.addFilter('jsonScript', data => JSON.stringify(data).replace(/</g, '\\u003c'))
	const { whatsappUrl } = require('./src/_data/site.json')
	if (!/^https:\/\/wa\.me\/message\/[a-zA-Z0-9_-]+$/.test(whatsappUrl)) {
		throw new Error('Use the public WhatsApp Business short link without a phone number.')
	}
	eleventyConfig.addFilter('searchEntries', pages => pages
		.filter(p => p.url && p.url !== '/' && p.url !== '/404.html' && p.url !== '/trustee-editing/' && p.data.title)
		.map(({url, data}) => [data.title, url, [data.summary, data.intro, data.description, data.schedule].filter(Boolean).join(' ')]))
	eleventyConfig.addPassthroughCopy({
		'node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-italic.woff2': 'assets/fonts/serif-italic.woff2'
	})

	// Ship only the font subsets and icons used on the site. No third-party requests.
	for (const face of ['dm-sans', 'source-serif-4']) {
		const dir = 'node_modules/@fontsource-variable/' + face
		eleventyConfig.addPassthroughCopy({
			[`${dir}/files/${face}-latin-wght-normal.woff2`]: `assets/fonts/${face}.woff2`,
			[`${dir}/LICENSE`]: `assets/fonts/${face}-license.txt`
		})
	}
	for (const icon of 'whatsapp arrow-right arrow-left chevron-down list x-lg search calendar3 calendar-event geo-alt people chat-dots envelope download plus dash clock camera book arrow-up-right file-earmark-pdf'.split(' ')) {
		eleventyConfig.addPassthroughCopy({
			[`node_modules/bootstrap-icons/icons/${icon}.svg`]: `assets/icons/${icon}.svg`
		})
	}
	eleventyConfig.addPassthroughCopy({ 'node_modules/bootstrap-icons/LICENSE': 'assets/icons/license.txt' })

	eleventyConfig.addFilter('readableDate', (value) => {
		const date = new Date(value)
		return new Intl.DateTimeFormat('en-GB', {
			day: 'numeric',
			month: 'long',
			year: 'numeric',
		}).format(date)
	})

	eleventyConfig.addCollection('activities', (collectionApi) => {
		return collectionApi
			.getFilteredByTag('activity')
			.sort((a, b) => (a.data.order ?? 999) - (b.data.order ?? 999))
	})

	eleventyConfig.addCollection('featuredActivities', (collectionApi) => {
		return collectionApi
			.getFilteredByTag('activity')
			.filter((item) => item.data.featured)
			.sort((a, b) => (a.data.order ?? 999) - (b.data.order ?? 999))
	})

	eleventyConfig.addCollection('updates', (collectionApi) => {
		return collectionApi.getFilteredByTag('update').sort((a, b) => b.date - a.date)
	})

	eleventyConfig.addCollection('latestUpdates', (collectionApi) => {
		return collectionApi
			.getFilteredByTag('update')
			.sort((a, b) => b.date - a.date)
			.slice(0, 3)
	})

	return {
		dir: {
			input: 'src',
			includes: '_includes',
			data: '_data',
			output: 'dist',
		},
		htmlTemplateEngine: 'njk',
		markdownTemplateEngine: 'njk',
	}
}
