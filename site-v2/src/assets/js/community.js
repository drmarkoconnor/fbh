// Keep the public list usable without JavaScript. The timetable is maintained in the CMS.
(() => {
	const form = document.querySelector('[data-activity-filters]')
	if (!form) return

	const query = form.elements.q
	const day = form.elements.day
	const clear = form.querySelector('button[type="reset"]')
	const output = form.querySelector('output')
	const empty = document.querySelector('[data-empty-activities]')
	const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
	const normalise = text => text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
	const rows = Array.from(document.querySelectorAll('#activity-results > li'), row => {
		const timing = normalise(row.querySelector('.community-schedule').textContent)
		const scheduled = days.filter(name => timing.includes(name.toLowerCase()))
		return {
			row,
			text: normalise(row.querySelector('.community-info').textContent + ' ' + timing),
			days: scheduled.length ? scheduled.map(name => name.toLowerCase()) : ['flexible']
		}
	})

	for (const name of [...days, 'By arrangement']) {
		const value = name === 'By arrangement' ? 'flexible' : name.toLowerCase()
		if (rows.some(entry => entry.days.includes(value))) day.add(new Option(name, value))
	}

	function applyFilters(updateURL = true) {
		const terms = normalise(query.value).split(' ')
		let count = 0
		for (const entry of rows) {
			const matchesTime = !day.value || entry.days.includes(day.value)
			entry.row.hidden = !matchesTime || !terms.every(term => entry.text.includes(term))
			if (!entry.row.hidden) count++
		}
		clear.hidden = !query.value && !day.value
		empty.hidden = count > 0
		output.textContent = count + (count === 1 ? ' activity' : ' activities')
		if (updateURL) {
			const url = new URL(location.href)
			for (const field of [query, day]) {
				const value = field.value.trim()
				if (value) url.searchParams.set(field.name, value)
				else url.searchParams.delete(field.name)
			}
			history.replaceState(history.state, '', url)
		}
	}

	const params = new URLSearchParams(location.search)
	query.value = (params.get('q') || '').slice(0, query.maxLength)
	day.value = (params.get('day') || '').toLowerCase()
	if (!day.value) day.value = ''
	form.addEventListener('submit', event => {
		event.preventDefault()
		applyFilters()
	})
	form.addEventListener('reset', event => {
		event.preventDefault()
		query.value = ''
		day.value = ''
		applyFilters()
		query.focus()
	})
	query.addEventListener('input', () => applyFilters())
	day.addEventListener('change', () => applyFilters())
	window.addEventListener('pageshow', () => applyFilters(false))
	applyFilters(false)
	form.hidden = false
})()
