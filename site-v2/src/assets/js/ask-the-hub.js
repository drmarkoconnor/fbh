// Search and FAQ matching run on this page. A visitor chooses whether to open a draft.
(() => {
	const $ = selector => document.querySelector(selector)
	const faq = JSON.parse($('#faq-data').textContent).items
	const {whatsapp, mail} = $('.foot').dataset
	const node = (tag, text, css) => {
		const el = document.createElement(tag)
		if (text) el.textContent = text
		if (css) el.className = css
		return el
	}
	const link = (text, href, css) => {
		const el = node('a', text, css)
		el.href = href
		return el
	}
	const nav = $('#main-nav')
	const menu = $('#menu-trigger')
	function toggleMenu(open) {
		nav.classList.toggle('open',open)
		menu.setAttribute('aria-expanded', String(open))
		menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
	}
	menu.hidden = false
	nav.classList.add('js-nav')
	menu.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')))
	document.addEventListener('keydown', e => {
		if (e.key === 'Escape' && nav.classList.contains('open')) {
			toggleMenu(false)
			menu.focus()
		}
	})
	document.addEventListener('click', e => {
		if (!e.target.closest('.masthead')) toggleMenu(false)
	})

	const day = $('#day-dialog')
	if (typeof day.showModal === 'function') {
		for (const a of document.querySelectorAll('[data-day-help]')) {
			a.setAttribute('aria-haspopup', 'dialog')
			a.setAttribute('aria-controls', day.id)
			a.addEventListener('click', e => {
				if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
				e.preventDefault()
				toggleMenu(false)
				if (nav.contains(a)) $('.day-link').focus()
				day.showModal()
			})
		}
	}

	function openFAQ() {
		if (!location.hash.startsWith('#faq-')) return
		const detail = document.getElementById(location.hash.slice(1))
		if (detail?.matches('details.faq')) {
			detail.open = true
			detail.scrollIntoView({block:'start'})
		}
	}
	openFAQ()
	window.addEventListener('hashchange', openFAQ)

	const questionForm = $('[data-ask]')
	if (questionForm && typeof lookupHubTopic === 'function') {
		const field = $('#hub-question')
		const panel = $('#answer')
		function showAnswer(question) {
			field.value = question
			const topic = lookupHubTopic(question)
			const close = node('button', '', 'icon-btn')
			close.setAttribute('aria-label','Close answer')
			close.append(node('i', '', 'ico close-icon'))
			close.addEventListener('click', () => {
				panel.hidden = true
				field.focus()
				field.select()
			})
			const links = node('div','','source-links')
			for (const [label,url] of topic.links) links.append(link(label,url))
			panel.replaceChildren(close,node('h3',topic.title),node('p',topic.text))
			// A problem at the venue may include a private code. Never copy one to a URL.
			if (topic.onTheDay) {
				panel.append(day.querySelector('.day-support a').cloneNode(true),links)
			} else {
				const draft = /\b(?:codes?|passwords?|passcodes?|pins?)\b|\d{4,}/i.test(question)
					? 'Hello, I need help with my Hub booking.' : question
				links.append(link('Email the team','mailto:' + mail + '?subject=Hub%20enquiry&body=' + encodeURIComponent(draft)))
				const ask = link(topic.needsTeam ? 'Ask the team on WhatsApp' : 'Follow up on WhatsApp', whatsapp,'text-link')
				ask.dataset.draft = draft
				ask.target = '_blank'
				ask.rel = 'noopener noreferrer'
				ask.prepend(node('i','','ico wa-icon'))
				panel.append(links,ask)
			}
			panel.hidden = false
			panel.focus({preventScroll:true})
			panel.scrollIntoView({block:'nearest'})
		}
		questionForm.hidden = false
		questionForm.addEventListener('submit', e => {
			e.preventDefault()
			const question = field.value.trim()
			if (question) showAnswer(question)
			else {
				field.value = ''
				field.reportValidity()
			}
		})
		field.addEventListener('input', () => { panel.hidden = true })
		document.querySelectorAll('[data-quick]').forEach(item => {
			item.addEventListener('click', e => {
				const answer = faq.find(entry => entry.id === item.dataset.quick)
				if (!answer || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
				e.preventDefault()
				showAnswer(answer.faqQuestion)
			})
		})
	}

	// WhatsApp Business short links discard per-question text on redirect.
	// Keep these editable drafts on the page. The day-help button goes straight to chat.
	const message = $('#whatsapp-draft')
	if (typeof message.showModal === 'function') {
		const field = $('#draft-text')
		const status = $('#copy-status')
		document.addEventListener('click', e => {
			const a = e.target.closest('a[data-draft]')
			if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
			e.preventDefault()
			field.value = a.dataset.draft
			status.textContent = ''
			message.showModal()
		})
		field.addEventListener('input', () => { status.textContent = '' })
		$('[data-copy-draft]').addEventListener('click', async () => {
			if (!field.value.trim()) {
				status.textContent = 'Write your message first.'
				field.focus()
				return
			}
			try {
				await navigator.clipboard.writeText(field.value)
				status.textContent = 'Copied. Open WhatsApp and paste your message.'
			} catch {
				field.focus()
				field.select()
				status.textContent = 'Your message is selected. Choose Copy on your device.'
			}
		})
		message.addEventListener('close', () => { field.value = '' })
	}

	const booking = $('#booking-leave-dialog')
	if (typeof booking.showModal === 'function') {
		const target = $('[data-booking-continue]')
		document.querySelectorAll('[data-external-booking]').forEach(a => a.addEventListener('click', e => {
			if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
			e.preventDefault()
			target.href = a.href
			target.textContent = a.dataset.bookingLabel || 'Continue to booking'
			booking.showModal()
		}))
		$('[data-stay]').addEventListener('click', () => booking.close())
	}
	for (const dialog of document.querySelectorAll('.hub-dialog')) {
		dialog.addEventListener('click', e => {
			if (e.target !== dialog) return
			const rect = dialog.getBoundingClientRect()
			if (e.clientY < rect.top || e.clientY > rect.bottom || e.clientX < rect.left || e.clientX > rect.right) dialog.close()
		})
	}
	const modal = $('#site-search')
	const trigger = $('[data-search-open]')
	const query = $('#site-query')
	const results = $('#site-results')
	const norm = text => text.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()
	const entries = JSON.parse($('#site-index').textContent).map(([title,url,detail]) => ({
		title,url,detail, type:url.startsWith('/activities/') ? 'Activity' : url.startsWith('/updates/') ? 'News' : 'Page'
	}))
	for (const f of faq) entries.push({title:f.faqQuestion, detail:f.faqTitle + ' ' + f.faqAnswer, url:'/faqs/#faq-' + f.id, type:'FAQ'})
	const top = ['/hire/availability/','/hire/','/activities/','/faqs/','/documents/','/contact/']
	function search() {
		const value = norm(query.value)
		const words = value.split(' ').filter(Boolean)
		function score(item) {
			if (!value) return top.includes(item.url) ? top.length - top.indexOf(item.url) : 0
			const title = norm(item.title)
			const body = norm(item.detail + ' ' + item.url)
			let weight = title.includes(value) ? 5 : 0
			for (const w of words) {
				if (title.includes(w)) weight += 3
				else if (body.includes(w)) weight++
				else return 0
			}
			return weight
		}
		const matches = entries.map(item => ({item,score:score(item)})).filter(row=>row.score>0).sort((a,b) => b.score-a.score)
		$('#result-count').textContent = !value ? 'Popular pages' : matches.length ? matches.length + (matches.length === 1 ? ' result' : ' results') : 'No matches. Try fewer words or ask the team.'
		results.replaceChildren()
		for (const {item} of matches) {
			const a = link(item.title,item.url)
			a.append(node('small',item.type))
			results.append(a)
		}
		if (!matches.length) results.append(link('Ask the Hub','/faqs/'),link('Contact the team','/contact/'))
		results.scrollTop = 0
	}
	if (typeof modal.showModal === 'function') {
		trigger.hidden = false
		trigger.addEventListener('click', () => {
			toggleMenu(false)
			query.value = ''
			search()
			modal.showModal()
			query.focus()
		})
		query.addEventListener('input',search)
		query.addEventListener('keydown', e => {
			if (e.key === 'Enter' && results.querySelector('a')) results.querySelector('a').click()
		})
		results.addEventListener('click', e => {
			const a = e.target.closest('a')
			if (!a) return
			modal.close()
			if (a.href === location.href) openFAQ()
		})
	}
	if ($('#photos')) {
		const photo = $('.hall-image img')
		const title = $('#photo-name')
		const album = [{image:photo.getAttribute('src'),alt:photo.alt,title:title.textContent},
			...JSON.parse($('#photos').textContent).filter(item=>/img_(6|7|5|4)\.jpg$/.test(item.image))]
		let active = 0
		$('.photo-controls').hidden = false
		document.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => {
			active = (active + Number(button.dataset.step) + album.length) % album.length
			const item = album[active]
			photo.src = item.image
			photo.alt = item.alt
			title.textContent = item.title
		}))
	}
})()
