const test = require("node:test")
const assert = require("node:assert/strict")
const lookup = require("../src/assets/js/hub-topics.js")
const { GOOGLE_MAPS_URL } = require("../lib/booking-calendar-config.cjs")

test("homepage prompts and routine questions lead to the right source", () => {
	for (const [question, source] of [
		["Kitchen & equipment", "/hire/facilities-and-equipment/"],
		["Music & sound", "/guides/"],
		["Getting here", GOOGLE_MAPS_URL],
		["Can I borrow crockery?", "/hire/facilities-and-equipment/"],
		["How many tables and chairs?", "/hire/facilities-and-equipment/"],
		["What’s the capacity with tables?", "/hire/"],
		["How late can we play music?", "/guides/"],
		["Is music allowed in the hall?", "/guides/"],
		["Do you have tea towels?", "/hire/facilities-and-equipment/"],
		["What are the hall dimensions?", "/hire/layout-and-outdoor-spaces/"],
		["How much are Pilates classes?", "/activities/"],
		["Is the hall free on Saturday?", "/hire/availability/"],
		["How do I book?", "/hire/availability/"],
		["Children’s birthday party", "/hire/availability/?room=hall"],
		["How do I contact a class organiser?", "/activities/"],
		["Is there Wi-Fi?", "/hire/terms-and-conditions/"],
		["What do I do with recycling?", "/hire/facilities-and-equipment/"]
	]) {
		const result = lookup(question)
		assert.equal(result.needsTeam, false, question)
		assert.ok(result.title && result.text && result.links[0][0])
		assert.equal(result.links[0][1], source, question)
	}
})

test("requests needing a person take priority over routine topics", () => {
	for (const question of [
		"Can I visit the hall before booking?", "How much does hall hire cost?",
		"Can we play music after 11?", "Music after 11pm?", "Can I play music past eleven?", "Can you confirm my booking?",
		"Can we put tables outside?", "Do I get my party deposit refunded?",
		"Book the football pitch", "Bouncy castle for a birthday party",
		"Wi-Fi password", "What’s the key code for my booking?", "Something else", ""
	]) {
		const result = lookup(question)
		assert.equal(result.needsTeam, true, question)
		assert.ok(result.links.length && result.text)
	}
})

const {items} = require("../src/_data/faqs.json")
const fs = require("node:fs")
const vm = require("node:vm")
const browserSource = fs.readFileSync(require.resolve("../src/assets/js/hub-topics.js"), "utf8")

function loadInPage(data) {
	const page = { document: { getElementById: id => id === "faq-data" && data } }
	vm.runInNewContext(browserSource, page)
	return page.lookupHubTopic
}

test("all website questions and WhatsApp prefills have the same approved response", () => {
	const client = loadInPage({textContent: JSON.stringify({items})})
	assert.equal(new Set(items.map(item => item.id)).size, items.length)
	for (const item of items) {
		const expected = {
			title: item.faqTitle, text: item.faqAnswer,
			links: item.links, needsTeam: item.needsTeam
		}
		if (item.id === "on-the-day") expected.onTheDay = true
		assert.equal(typeof item.needsTeam, "boolean")
		assert.ok(item.links.length)
		assert.doesNotMatch(item.faqAnswer, /<|>|\b\d{4,}\b/)
		const question = "Hello Flax Bourton Hub, " + item.faqQuestion
		assert.deepEqual(lookup(question), expected, item.id)
		assert.deepEqual(JSON.parse(JSON.stringify(client(item.faqQuestion))), expected, item.id)
	}
})

test("common free-text enquiries give a relevant answer without promising a booking", () => {
	for (const [q,id] of [
		["How many chairs are there?", "furniture"],
		["How many plates are available?", "crockery"],
		["What time do I need to stop playing music?", "music"],
		["What time must music stop?", "music"],
		["Where is the village hall?", "directions"],
		["Do I have to take all my rubbish away?", "waste"],
		["What size is the hall?", "dimensions"],
		["How many chairs do you provide?", "furniture"],
		["Do you supply cutlery?", "crockery"],
		["Can I use wi-fi for streaming?", "wifi"],
		["What is the postcode?", "directions"],
		["How many people can sit at tables?", "capacity"],
		["Is the main hall available on the 24th of May?", "booking"],
		["Is there a microwave in the kitchen?", "kitchen"],
		["What’s on?", "groups"],
		["Can we take tables outside?", "outdoor"]
	]) {
		assert.deepEqual(lookup(q), lookup(items.find(x => x.id === id).faqQuestion), q)
	}
})

test("unclear questions, conflicting topics and private details are handed to the team", () => {
	for (const question of [
		"How big is the meeting room?", "How long can I hire the hall?",
		"How late can I use the hall?", "Can I have a music extension until midnight?",
		"Where is my book?", "Can I hire a car?", "Write me a poem about chairs",
		"The chair I used was broken", "Is there a kitchen and can I play music?",
		"Can I serve food to guests in the kitchen?", "Will my table fit outside?",
		"Please give me the password", "What’s the door code for 26 April?",
		"Can I request a refund?", "Can we have 260 people?", "£150 to hire the hall?",
		"https://example.invalid/private", null, {}, "x".repeat(512)
	]) {
		const response = lookup(question)
		assert.equal(response.needsTeam, true, String(question))
		assert.doesNotMatch(response.text, /example\.invalid|26 April|260|£150/)
	}
})

test("missing or unusable FAQ data fails safely", () => {
	for (const data of [null, {textContent:"{"}, {textContent:'{"items":[]}'},
		{textContent: JSON.stringify({items: [
			{faqQuestion:"Kitchen",faqTitle:"Kitchen",faqAnswer:"Foo",links:[["bad","//example.invalid/"]],needsTeam:false}
		]})}]) {
		assert.equal(loadInPage(data)("Kitchen").needsTeam, true)
	}
})

test("problems during a hire get day help before general FAQs", () => {
	for (const q of ["I'm locked out", "I'm outside with no code", "I can't get into the hall", "The door won’t open",
		"My code 4321 isn't working", "The alarm won't stop", "No heating", "The microphone is broken",
		"The toilet is blocked", "We are at the hall now and need help", "What is the emergency number?", "What if something goes wrong on the day?"]) {
		const result = lookup(q)
		assert.equal(result.onTheDay, true, q)
		assert.equal(result.needsTeam, true)
		assert.match(result.text, /WhatsApp/)
		assert.match(result.text, /send us a WhatsApp message/)
		assert.doesNotMatch(result.text, /4321|emergency (number|contact)|call the team|booking email/)
	}
	for (const q of ["When will I get access instructions?", "Can we get in early?", "Will there be heating?",
		"Can we put chairs outside?", "How do I change a booking?", "Can I use the microphone?"]) {
		assert.ok(!lookup(q).onTheDay, q)
	}
})
