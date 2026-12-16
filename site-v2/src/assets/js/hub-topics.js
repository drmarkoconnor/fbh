// One set of published answers for the website and the WhatsApp webhook.
// In the browser the page includes the same { items } JSON in #faq-data.
function lookupHubTopic(query) {
	const fallback = {
		title: "Ask the bookings team",
		text: "I couldn’t match that to a single Hub guide. Try asking one question at a time, or ask the bookings team for help.",
		links: [["Contact the Hub", "/contact/"], ["Browse the FAQs", "/faqs/"]],
		needsTeam: true
	}
	if (typeof query !== "string" || query.length > 400 || /https?:\/\//i.test(query)) return fallback
	let data
	try {
		data = typeof module !== "undefined" && module.exports
			? require("../../_data/faqs.json")
			: JSON.parse(document.getElementById("faq-data").textContent)
	} catch {
		return fallback
	}
	if (!Array.isArray(data?.items) || data.items.some(item => !item)) return fallback

	const normalise = value => String(value || "").toLowerCase().replace(/[’']/g, "")
		.replace(/[^a-z0-9£]+/g, " ").replace(/\bvillage hall\b/g, "hall").trim()
	const q = normalise(query).replace(/^(?:(?:hi|hello|dear)(?: flax bourton)?(?: hub)?(?: team)? |faq )+/, "")
	if (!q) return fallback

	function reply(item) {
		if (!item?.faqTitle || !item.faqAnswer || !Array.isArray(item.links)) return fallback
		const links = item.links.filter(pair => Array.isArray(pair) && pair[0] && typeof pair[1] === "string" &&
			/^(?:\/[a-z0-9/_?&=.-]+|https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=[\d,.-]+)$/i.test(pair[1]) &&
			!pair[1].startsWith("//"))
		if (!links.length) return fallback
		return {
			title: item.faqTitle, text: item.faqAnswer, links,
			...(item.id === "on-the-day" ? {onTheDay: true} : {}),
			needsTeam: item.needsTeam !== false
		}
	}
	const answer = id => reply(data.items.find(item => item.id === id))

	// Every FAQ prefill works verbatim, including new questions added in the CMS.
	const exact = data.items.filter(item => normalise(item.faqQuestion) === q || normalise(item.faqTitle) === q)
	if (exact.length) return exact.length === 1 ? reply(exact[0]) : fallback

	// A problem during a hire takes precedence over advance booking instructions.
	const blocked = /\b(locked (?:out|in)|(?:cant|cannot|unable to) (?:get (?:in|into|out)|open the door|lock up)|lost (?:the |my )?keys?|outside (?:with )?(?:no|without a) code|no (?:electricity|heating|hot water|water|power|lights)|power cut)\b/
	const facility = /\b(doors?|keys?|key ?(?:box|safe)|locks?|codes?|alarm|heating|lights?|power|electricity|taps?|water|toilets?|loo|fridge|oven|kitchen|equipment|sound|speakers?|microphone|projector|wi fi|wifi)\b/
	const fault = /\b(stuck|broken|blocked|leak\w*|flood\w*|failed|faulty|going off|wont (?:stop|open|shut|lock|unlock|turn|start|work|connect)|(?:doesnt|does not|wont) work|(?:not|isnt|stopped|has stopped) working|cant (?:open|close|lock|unlock|connect|use|turn on))\b/
	const atVenue = /\b(on the day|at the (?:hub|hall) (?:now|today)|here now|during (?:our|my|the) (?:hire|booking|event)|hiring (?:the )?(?:hub|hall) today)\b/
	if (blocked.test(q) || (facility.test(q) && fault.test(q)) ||
		(atVenue.test(q) && /\b(help|problem|issue|trouble|contact|whatsapp|wrong|support)\b/.test(q)) ||
		/\b(urgent help|emergency (?:contact|number|phone)|help (?:now|today)|whatsapp (?:help|number)|problem (?:at|with) the (?:hub|hall))\b/.test(q)) return answer("on-the-day")

	// These requests always need a person. Don’t try to answer one part of a mixed request.
	if (/\b(passwords?|codes?|passcodes?|keys?|alarm|pin|keybox|locked|access instructions?|arrival instructions?)\b/.test(q))
		return answer("access")
	if (/\b(refund\w*|cancel\w*|reschedul\w*|amend\w*|change|move|postpone)\b/.test(q))
		return answer("change")
	if (/\b(confirm\w*|payment\w*|paid|invoice\w*|existing booking)\b/.test(q))
		return answer("confirmation")
	if (/\b(outside|outdoors?|grass|lawn|garden|field|pitch|apron|bbq|barbecue|marquee|overflow)\b/.test(q))
		return answer("outdoor")
	if (/\b(bouncy|inflatables?)\b/.test(q)) return answer("inflatables")
	if (/\b(decorat\w*|bunting)\b/.test(q)) return answer("decoration")
	if (/\b(alcohol|bar|beer|wine for sale)\b/.test(q)) return answer("alcohol")
	if (/\b(pets?|dogs?|animals?)\b/.test(q)) return answer("pets")
	if (/\b(park(?:ing)?|drop off|accessible|accessibility|wheelchair|step free|disabled)\b/.test(q))
		return answer("parking")
	if (/\b(projectors?|(?:projection |presentation )?screens?)\b/.test(q)) return answer("projector")
	if (/\b(viewing|view the (?:hub|hall)|visit the (?:hub|hall)|look (?:round|around)|see the hall|tour)\b/.test(q))
		return answer("visits")
	if (/\b(exception\w*|permission|special arrangements?|waive\w*|approv\w*|extend\w*|licen[cs]\w*|insurance|early|midnight|complaint|broken|after 11|past 11|damag\w*)\b/.test(q))
		return fallback
	const group = /\b(class(?:es)?|groups?|tots|beats dance|pilates|writing group)\b/.test(q)
	if (/£|\b(cost\w*|prices?|pricing|how much|charges?|rates?|fees?|discounts?|quote|tariffs?|deposits?)\b/.test(q)
		&& (!group || /\b(hire|hiring|deposit|hall|rent)\b/.test(q))) return answer("price")

	// Only answer a single recognised topic. Require the remaining words to fit a
	// routine enquiry, so e.g. a mention of a chair in a complaint isn't enough.
	const topics = {
		directions: /\b(getting here|get there|get to (?:the )?(?:hub|hall)|find you|find the hub|where are you|where(?:s| is) (?:the )?(?:hub|hall|flax bourton)|directions?|location|postcode|post code|address|map)\b/g,
		dimensions: /\b(dimensions?|measurements?|floor plan|how (?:big|large|wide|long) (?:is|are)|size of|hall size|what size)\b/g,
		capacity: /\b(capacity|how many (?:people|guests|children|adults|seats)|how many (?:can|does|will) (?:fit|the hall|the meeting room|it hold)|hall hold|people fit|meeting room size)\b/g,
		furniture: /\b(tables?|chairs?|trestles?|furniture)\b/g,
		crockery: /\b(crockery|cutlery|plates?|dishes|mugs?|cups?|bowls?|glasses|glassware|utensils?|spoons?|knives|forks?)\b/g,
		linen: /\b(linen|table ?cloths?|dish ?cloths?|tea ?towels?)\b/g,
		kitchen: /\b(kitchen|fridges?|microwave|oven|hob|kettles?|water urn|grill|cooker)\b/g,
		music: /\b(music|sound|audio|speakers?|blue ?tooth|lighting|microphones?|mic|disco)\b/g,
		wifi: /\b(wi ?fi|internet|streaming)\b/g,
		waste: /\b(waste|rubbish|bins?|recycling|recycle|litter)\b/g,
		groups: /\b(groups?|class(?:es)?|whats on|what is on|activities|activity|organi[sz]ers?|pilates|dance|tots|writing|football)\b/g,
		parties: /\b(part(?:y|ies)|birthdays?)\b/g
	}
	const intent = Object.keys(topics).filter(id => q.search(topics[id]) !== -1)
	// Capacity seated at tables and kitchen crockery are single questions.
	if (intent.includes("capacity") && intent.includes("furniture") && /\b(?:at|with|using) (?:the )?(?:tables?|chairs?)\b/.test(q))
		intent.splice(intent.indexOf("furniture"), 1)
	if (intent.includes("crockery") && intent.includes("kitchen") && /\bkitchen (?:crockery|cutlery|utensils|glasses|plates)\b/.test(q))
		intent.splice(intent.indexOf("kitchen"), 1)
	if (!intent.length && /\b(book(?:ing)?s?|(?:hall|hub|room) free|availability|(?:hall|hub|room) available|hire|calendar|booking online|reserv(?:e|ation)s?)\b/.test(q))
		intent.push("booking")
	if (intent.length !== 1) return fallback
	const id = intent[0]
	let request = topics[id] ? q.replace(topics[id], "") : q
	if (id === "music") request = request.replace(/\bhow (?:late|long)\b/g, "")
	if (id === "dimensions" && /\b(meeting|booking|book|hire|room|my)\b/.test(q)) return fallback
	if (id === "booking") {
		// Give a calendar link for a date enquiry, never a yes/no availability claim.
		request = request.replace(/\b(?:\d{1,4}(?:st|nd|rd|th)?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/g, "")
	}
	const allowed = {
		booking: /^(availability|calendar|reservations?|reserve|free|dates?|when|today|tomorrow|weekend|evening|next|this|saturday|sunday|monday|tuesday|wednesday|thursday|friday|check|make|request|online|spaces?)$/,
		music: /^(play|playing|stop|off|switch|time|must|when|until|finish|recorded|live|connect|system|setup|allowed|included)$/,
		groups: /^(sign|up|join|contact|fees?|much|prices?|costs?|when|time|where|find|run|beats|creative|kids|happening|timetable|schedule|session|sessions|places?)$/,
		capacity: /^(fit|seat|seated|standing|hold|come|invite|attend|using|chairs?|tables?|sit|maximum|accommodate|guests?|people|sitting|down|if|for)$/,
		dimensions: /^(wide|long|length|width)$/,
		directions: /^(located|find|where|get)$/,
		furniture: /^(extra|round|more|trestle|childrens|many|full|size|request|borrow|included|supplied|provided|provide|supply)$/,
		kitchen: /^(facilities|equipment|included|many|appliances|provided|has|provide|contains?)$/,
		crockery: /^(borrow|request|kitchen|many|wine|dinner|supply|provide|supplied|included|provided)$/,
		linen: /^(bring|own|provided|supply|supplied)$/,
		wifi: /^(fast|reliable|connection|like|stream|good|suitable|enough|gaming|movie|film|video)$/,
		waste: /^(where|take|put|leave|away|remove|disposal|facilities|home|all|must|bring|bags)$/,
		parties: /^(childrens|childs|kids|planning|plan|organise|arrange|hold|host|request)$/
	}
	const common = /^(the|a|an|and|or|is|are|can|could|we|i|us|me|my|your|you|it|our|to|by|of|from|in|at|there|do|does|has|have|whats|what|how|for|with|on|available|use|using|some|any|need|know|tell|about|please|thanks|thank|flax|bourton|village|hub|hall|main|meeting|room|hire|book|booking|find|out)$/
	const rest = request.split(/\s+/).filter(Boolean)
	if (rest.some(word => !common.test(word) && !allowed[id].test(word))) return fallback
	return answer(id)
}

if (typeof module !== "undefined" && module.exports) module.exports = lookupHubTopic
