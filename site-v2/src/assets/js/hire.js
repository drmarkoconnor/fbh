(() => {
	const filters = document.querySelector('[data-room-filters]')
	if (filters) {
		let frame = document.querySelector('#booking-calendar-embed')
		const status = document.querySelector('#calendar-status')
		const spaces = Array.from(filters.querySelectorAll('[data-room-code]'))
		const reminders = [
			'The bookings team reviews each request.',
			'Up to 200 people, or around 140 with tables and chairs.',
			'The meeting room seats up to 8 people.',
			'Registered sports teams only, for training and matches.'
		]

		function showSelection() {
			const code = new URLSearchParams(location.search).get('room')
			const current = spaces.find(link => link.dataset.roomCode === code) || spaces[0]
			for (const link of spaces) {
				if (link === current) link.setAttribute('aria-current', 'true')
				else link.removeAttribute('aria-current')
			}
			const label = current.textContent.trim()
			frame.title = label + ' availability calendar'
			status.textContent = label + ' · ' + (reminders[spaces.indexOf(current)] || reminders[0])
			if (frame.src !== current.dataset.embedUrl) {
				// Avoid adding a second history entry for the iframe navigation.
				const replacement = frame.cloneNode(false)
				replacement.src = current.dataset.embedUrl
				replacement.hidden = false
				frame.replaceWith(replacement)
				frame = replacement
			}
		}
		filters.hidden = false
		showSelection()
		filters.addEventListener('click', event => {
			const link = event.target.closest('[data-room-code]')
			if (!link || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
			event.preventDefault()
			if (link.hasAttribute('aria-current')) return
			history.pushState(null, '', link.href)
			showSelection()
		})
		window.addEventListener('popstate', showSelection)
	}

	const viewer = document.querySelector('.hire-lightbox')
	if (!viewer || typeof viewer.showModal !== 'function') return
	const photos = Array.from(document.querySelectorAll('[data-gallery-photo]'))
	const image = viewer.querySelector('img')
	const heading = viewer.querySelector('h2')
	const caption = viewer.querySelector('#hire-caption')
	const guide = viewer.querySelector('[data-guide]')
	const count = viewer.querySelector('[data-count]')
	let index = 0

	function displayPhoto(position) {
		index = (position + photos.length) % photos.length
		const thumbnail = photos[index]
		const info = thumbnail.closest('figure').querySelector('figcaption')
		const related = info.querySelector('a')
		image.src = thumbnail.href
		image.alt = thumbnail.querySelector('img').alt
		heading.textContent = info.querySelector('h2').textContent
		caption.textContent = thumbnail.dataset.caption
		guide.href = related.href
		guide.textContent = related.textContent
		count.textContent = (index + 1) + ' / ' + photos.length
		viewer.scrollTop = 0
	}

	photos.forEach((photo, position) => {
		photo.setAttribute('aria-haspopup', 'dialog')
		photo.addEventListener('click', event => {
			if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
			event.preventDefault()
			displayPhoto(position)
			viewer.showModal()
		})
	})
	viewer.querySelectorAll('[data-photo-step]').forEach(button => {
		button.addEventListener('click', () => displayPhoto(index + Number(button.dataset.photoStep)))
	})
	viewer.addEventListener('keydown', event => {
		if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
			event.preventDefault()
			displayPhoto(index + (event.key === 'ArrowRight' ? 1 : -1))
		}
	})
	viewer.addEventListener('click', event => {
		if (event.target !== viewer) return
		const box = viewer.getBoundingClientRect()
		if (event.clientX < box.left || event.clientX > box.right ||
			event.clientY < box.top || event.clientY > box.bottom) viewer.close()
	})
})()
