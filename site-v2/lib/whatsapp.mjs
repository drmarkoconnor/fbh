import { createHmac, timingSafeEqual } from 'node:crypto'
import lookupHubTopic from '../src/assets/js/hub-topics.js'

const maxBytes = 1024 * 1024
const hubOrigin = 'https://flaxbourtonhub.org'
const team = 'bookings@flaxbourtonhub.org'
const array = value => Array.isArray(value) ? value : []
const mac = (key, data) => createHmac('sha256', key).update(data).digest()
const respond = (status, body = '') => new Response(body, {
	status,
	headers: {
		'Content-Type': 'text/plain; charset=utf-8',
		'Cache-Control': 'no-store',
		'X-Content-Type-Options': 'nosniff',
		'X-Robots-Tag': 'noindex'
	}
})

function verify(request, token) {
	const params = new URL(request.url).searchParams
	const supplied = Buffer.from(params.get('hub.verify_token') || '')
	const challenge = params.get('hub.challenge')
	if (params.get('hub.mode') !== 'subscribe' || !challenge || challenge.length > 256 ||
		supplied.length !== Buffer.byteLength(token) || !timingSafeEqual(supplied, Buffer.from(token)))
		return respond(403)
	return respond(200, challenge)
}

function* incoming(payload, accountId, phoneId, testers, now) {
	if (payload?.object !== 'whatsapp_business_account') return
	for (const entry of array(payload.entry)) {
		if (entry?.id !== accountId) continue
		for (const change of array(entry.changes)) {
			const value = change?.value
			if (change?.field !== 'messages' || value?.messaging_product !== 'whatsapp' ||
				value.metadata?.phone_number_id !== phoneId) continue
			for (const msg of array(value.messages)) {
				if (msg?.type !== 'text' || msg.group_id || msg.from === value.metadata.display_phone_number ||
					!testers.has(msg.from) || typeof msg.text?.body !== 'string' ||
					typeof msg.id !== 'string' || !msg.id.startsWith('wamid.') || msg.id.length > 512) continue
				const age = now - Number(msg.timestamp)
				// A delayed callback should never start an old conversation again.
				if (!Number.isInteger(age) || age > 900 || age < -60) continue
				const question = msg.text.body.trim()
				if (!question || /^(stop|unsubscribe|thanks?|thank you)[.! ]*$/i.test(question)) continue
				yield { id: msg.id, to: msg.from, question }
			}
		}
	}
}

// Keep all links and wording under site control. A visitor's message is never
// included in a reply or used as a URL. Complex enquiries go to the team.
function answer(question) {
	const topic = lookupHubTopic(question.length <= 500 ? question : '')
	const links = topic.links.flatMap(([, path]) => {
		const url = new URL(path, hubOrigin)
		if (url.origin === hubOrigin || (url.origin === 'https://www.google.com' && url.pathname.startsWith('/maps/')))
			return [url.href]
		return []
	})
	// Keep help during a hire in WhatsApp. Do not redirect hirers to email.
	if (topic.onTheDay) return ['Flax Bourton Hub · Automated reply', topic.text, ...links].join('\n\n')
	const help = topic.needsTeam
		? 'Please email the bookings team at ' + team + ' for a personal reply.'
		: 'Any other questions? ' + team
	return ['Flax Bourton Hub · Automated reply', topic.text, ...links, help].join('\n\n')
}

export async function handleWebhook(request, deploy, {get, store, send, now}) {
	if (!['deploy-preview', 'branch-deploy'].includes(deploy?.context) || deploy.published)
		return respond(404)
	const token = get('WA_VERIFY_TOKEN')
	if (!token) return respond(404)
	if (request.method === 'GET') return verify(request, token)
	if (request.method !== 'POST') return respond(405)

	const secret = get('WA_APP_SECRET')
	if (!secret) return respond(503)
	const signature = request.headers.get('X-Hub-Signature-256') || ''
	if (!/^sha256=[0-9a-f]{64}$/i.test(signature)) return respond(403)
	if (Number(request.headers.get('Content-Length')) > maxBytes) return respond(413)
	const bytes = Buffer.from(await request.arrayBuffer())
	if (bytes.length > maxBytes) return respond(413)
	if (!timingSafeEqual(mac(secret, bytes), Buffer.from(signature.slice(7), 'hex'))) return respond(403)
	if (get('WA_AUTOREPLY_ENABLED') !== 'true') return respond(200)

	const accountId = get('WA_BUSINESS_ACCOUNT_ID')
	const phoneId = get('WA_PHONE_NUMBER_ID')
	const version = get('WA_GRAPH_VERSION') || 'v27.0'
	const accessToken = get('WA_ACCESS_TOKEN')
	const testers = new Set((get('WA_TEST_NUMBERS') || '').split(',').map(n => n.trim()).filter(n => /^[1-9]\d{6,14}$/.test(n)))
	if (!accessToken || !/^\d+$/.test(accountId) || !/^\d+$/.test(phoneId) ||
		!/^v\d{1,3}\.\d{1,2}$/.test(version) || !testers.size) return respond(503)

	let payload
	try { payload = JSON.parse(bytes.toString('utf8')) }
	catch { return respond(400) }

	const endpoint = 'https://graph.facebook.com/' + version + '/' + phoneId + '/messages'
	for (const {id, to, question} of incoming(payload, accountId, phoneId, testers, Math.floor(now() / 1000))) {
		// Claim before sending. Duplicate callbacks and concurrent workers cannot
		// both claim the same id. A timeout with uncertain delivery keeps its claim.
		const key = mac(secret, 'receipt:' + id).toString('hex')
		try {
			const body = answer(question)
			const receipts = store()
			const {modified} = await receipts.set(key, '1', {onlyIfNew: true})
			if (!modified) continue
			const result = await send(endpoint, {
				method: 'POST',
				headers: {Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json'},
				body: JSON.stringify({
					messaging_product: 'whatsapp',
					recipient_type: 'individual',
					to, type: 'text', text: {preview_url: false, body}
				}),
				redirect: 'error', signal: AbortSignal.timeout(4500)
			})
			if (!result.ok) {
				// Retry only a definite throttle. Do not log payloads, tokens or recipients.
				if (result.status === 429) await receipts.delete(key)
				console.warn('WhatsApp reply rejected, HTTP', result.status)
				return respond(503)
			}
		} catch {
			console.warn('WhatsApp reply could not be verified. Check the preview configuration and inbox.')
			return respond(503)
		}
	}
	return respond(200)
}
