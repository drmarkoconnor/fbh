import { getStore } from '@netlify/blobs'
import { handleWebhook } from '../../lib/whatsapp.mjs'

// A preview can receive only signed callbacks, and only named testers get replies.
// Production remains inert even if somebody accidentally copies the settings.
export default function whatsapp(request, context) {
	return handleWebhook(request, context.deploy, {
		get: key => Netlify.env.get(key),
		// This store is intentionally shared by successive previews so replacing a
		// deploy cannot replay a message. No other application data lives here.
		store: () => getStore('hub-whatsapp-preview-receipts'),
		send: fetch,
		now: Date.now
	})
}
