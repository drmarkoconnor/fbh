import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {handleWebhook} from '../lib/whatsapp.mjs'
import whatsapp from '../netlify/functions/whatsapp.mjs'

// All values are invented. No network, real Netlify storage or environment access.
const deploy = {context: 'deploy-preview', published: false}
const url = 'https://example.invalid/.netlify/functions/whatsapp'
const now = 1800000000
const tester = '447700900001'
const event = (question = 'How many chairs are there?', override = {}) => ({
	from: tester, id: 'wamid.fixture', timestamp: String(now), type: 'text',
	text: {body: question}, ...override
})
function body(messages, metadata = {}) {
	return JSON.stringify({
		object: 'whatsapp_business_account',
		entry: [{id: '123', changes: [{field: 'messages', value: {
			messaging_product: 'whatsapp', metadata: {phone_number_id: '456', ...metadata},
			messages, statuses: [{status: 'sent'}]
		}}]}]
	})
}
function fixture() {
	const env = {
		WA_VERIFY_TOKEN: 'test-verification-only', WA_APP_SECRET: 'mock-key',
		WA_BUSINESS_ACCOUNT_ID: '123', WA_PHONE_NUMBER_ID: '456',
		WA_ACCESS_TOKEN: 'mock-access', WA_TEST_NUMBERS: tester, WA_AUTOREPLY_ENABLED: 'true'
	}
	const sent = []
	const seen = new Map()
	const deps = {
		get: k => env[k], now: () => now * 1000,
		store: () => ({
			set(key, value, options) {
				assert.deepEqual(options, {onlyIfNew: true})
				if (seen.has(key)) return {modified: false}
				seen.set(key, value)
				return {modified: true}
			},
			delete(key) { seen.delete(key) }
		}),
		send: async (endpoint, init) => {
			sent.push({endpoint, init, data: JSON.parse(init.body)})
			return new Response('{}')
		}
	}
	const get = params => handleWebhook(new Request(url + '?' + new URLSearchParams(params)), deploy, deps)
	const sign = raw => 'sha256=' + createHmac('sha256', env.WA_APP_SECRET).update(raw).digest('hex')
	const post = (raw, signature = sign(raw)) => handleWebhook(new Request(url, {
		method: 'POST', body: raw, headers: {'x-hub-signature-256': signature}
	}), deploy, deps)
	return {deps, sent, seen, env, post, get, sign}
}

test('the deployed function refuses production, published deploys and unknown contexts', async () => {
	for (const target of [{context:'production'}, {...deploy, published:true}, {}, undefined]) {
		assert.equal((await whatsapp(new Request(url), {deploy:target})).status, 404)
	}
})
test('Meta verification requires subscribe, a token match and a nonempty challenge', async () => {
	const {env,get} = fixture()
	const ok = {'hub.mode':'subscribe', 'hub.challenge':'012345', 'hub.verify_token':env.WA_VERIFY_TOKEN}
	const response = await get(ok)
	assert.equal(response.status, 200)
	assert.equal(response.headers.get('cache-control'), 'no-store')
	assert.equal(await response.text(),'012345')
	for (const field of Object.keys(ok)) assert.equal((await get({...ok,[field]:''})).status, 403)
	assert.equal((await get({...ok,'hub.verify_token':'test-verification-fake'})).status, 403)
	delete env.WA_VERIFY_TOKEN
	assert.equal((await get(ok)).status, 404)
})
test('validate the exact payload bytes before parsing and never enable by default', async () => {
	const {post,sign,env,sent} = fixture()
	const raw = body([event()])
	assert.equal((await post(raw + ' ',sign(raw))).status,403)
	assert.equal((await post(raw,'sha256=xxx')).status,403)
	assert.equal((await post(raw,'')).status,403)
	assert.equal((await post('bad json')).status,400)
	assert.equal((await post('a'.repeat(1024*1024+1))).status,413)
	delete env.WA_AUTOREPLY_ENABLED
	assert.equal((await post(raw)).status,200)
	env.WA_AUTOREPLY_ENABLED = 'true'
	for (const key of ['WA_ACCESS_TOKEN','WA_PHONE_NUMBER_ID','WA_BUSINESS_ACCOUNT_ID','WA_TEST_NUMBERS']) {
		const old = env[key]
		env[key] = ''
		assert.equal((await post(raw)).status,503)
		env[key] = old
	}
	assert.equal(sent.length,0)
})
test('ignore status callbacks, app echoes, stale messages, non-testers and other accounts', async () => {
	const {post,sent,seen} = fixture()
	const raw = body([event()])
	for (const payload of [
		body(undefined),body([event()],{phone_number_id:'789'}),raw.replace('"123"','"999"'),
		raw.replace('"field":"messages"','"field":"smb_message_echoes"'),
		raw.replace('whatsapp_business_account','other'),body([
			event('Stop'),event(''),event('Thanks!'),event('Hi',{type:'image'}),
			event('Hi',{from:'447700900002'}),event('Hi',{group_id:'group'}),
			event('Hi',{timestamp:String(now-901)}),event('Hi',{timestamp:'bad'}),
			event('Hi',{timestamp:String(now+200)}),event('Hi',{id:''})
		])
	]) assert.equal((await post(payload)).status,200)
	assert.equal(sent.length,0)
	assert.equal(seen.size,0)
})
test('reply once across duplicate callbacks, using only the shared answer and its sources', async () => {
	const {sent,post,seen,env} = fixture()
	const raw = body([event(),event()])
	const results = await Promise.all([post(raw),post(raw)])
	assert.deepEqual(results.map(r=>r.status),[200,200])
	assert.equal(sent.length,1)
	assert.equal(seen.size,1)
	assert.match([...seen.keys()][0],/^[a-f0-9]{64}$/)
	assert.deepEqual([...seen.values()],['1'])
	const {endpoint,init,data} = sent[0]
	assert.equal(endpoint,'https://graph.facebook.com/v27.0/456/messages')
	assert.equal(init.headers.Authorization,'Bearer '+env.WA_ACCESS_TOKEN)
	assert.equal(data.to,tester)
	assert.equal(data.messaging_product,'whatsapp')
	assert.equal(data.type,'text')
	assert.equal(data.text.preview_url,false)
	assert.match(data.text.body,/45/)
	assert.ok(data.text.body.includes('https://flaxbourtonhub.org/hire/facilities-and-equipment/'))
})
test('outside space and unknown requests receive a human contact, no untrusted content', async () => {
	const {sent,post} = fixture()
	const raw = body([event('Can we take tables outside?'),event('zzzzz https://example.invalid/private',{id:'wamid.second'})])
	assert.equal((await post(raw)).status,200)
	assert.equal(sent.length,2)
	for (const reply of sent) {
		assert.ok(reply.data.text.body.includes('bookings@flaxbourtonhub.org'))
		assert.ok(!reply.data.text.body.includes('example.invalid'))
	}
	assert.ok(sent[0].data.text.body.includes('https://flaxbourtonhub.org/hire/layout-and-outdoor-spaces/'))
})
test('a rejected throttle is retryable, while uncertain delivery is never duplicated', async t => {
	t.mock.method(console,'warn',()=>{})
	const {deps,post,seen} = fixture()
	const raw = body([event()])
	deps.send = async () => new Response('',{status:429})
	assert.equal((await post(raw)).status,503)
	assert.equal(seen.size,0)
	let attempts = 0
	deps.send = async () => { attempts++; throw new Error('timeout') }
	assert.equal((await post(raw)).status,503)
	assert.equal((await post(raw)).status,200)
	assert.equal(attempts,1)
})

test('every website FAQ prefill returns its published answer, a source and a route to a person', async () => {
	const {sent, post} = fixture()
	const file = new URL('../src/_data/faqs.json', import.meta.url)
	const {items} = JSON.parse(readFileSync(file, 'utf8'))
	assert.ok(items.length > 0)
	for (const item of items) {
		const raw = body([event(item.faqQuestion, {id:'wamid.'+item.id})])
		assert.equal((await post(raw)).status,200)
		const reply = sent.pop().data.text.body
		assert.ok(reply.includes(item.faqAnswer),item.id)
		assert.ok(reply.includes(new URL(item.links[0][1], 'https://flaxbourtonhub.org').href),item.id)
		if (item.id === 'on-the-day') {
			assert.match(reply, /send us a WhatsApp message/)
			assert.doesNotMatch(reply, /Please email the bookings team/)
		} else {
			assert.ok(reply.includes('bookings@flaxbourtonhub.org'))
			if (item.needsTeam) assert.ok(reply.includes('personal reply'))
		}
		assert.ok(reply.length <= 4096)
	}
})
