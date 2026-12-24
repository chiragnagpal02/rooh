import { createHmac, timingSafeEqual } from 'crypto'

const GRAPH_URL = 'https://graph.facebook.com/v18.0'

// Template wording lives in Meta, not here. Set WHATSAPP_TEMPLATE_SUFFIX (for
// example "_v2") once the reworded templates are approved; until then the
// existing ones are used. Both versions take the same parameters in the same order.
export type TemplateName =
  | 'rooh_welcome'      // their first name, owner's first name
  | 'rooh_prompt'       // their first name, question
  | 'rooh_reaction'     // owner's first name, emoji, message
  | 'rooh_notify_child' // owner's first name, their first name

async function send(to: string, payload: Record<string, unknown>): Promise<boolean> {
  const token = process.env.WHATSAPP_API_KEY
  const phoneId = process.env.WHATSAPP_PHONE_ID

  if (!token || !phoneId) {
    console.log('[WhatsApp not configured] Message not sent')
    return false
  }

  try {
    const response = await fetch(`${GRAPH_URL}/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, ...payload }),
    })
    if (!response.ok) {
      console.error('WhatsApp send failed:', await response.text())
    }
    return response.ok
  } catch (err) {
    console.error('WhatsApp send error:', err)
    return false
  }
}

/** Free-form text. WhatsApp only delivers it within 24 hours of their last message. */
export function sendWhatsAppMessage(to: string, message: string): Promise<boolean> {
  return send(to, { type: 'text', text: { body: message } })
}

export function sendWhatsAppTemplate(
  to: string,
  name: TemplateName,
  parameters: string[]
): Promise<boolean> {
  return send(to, {
    type: 'template',
    template: {
      name: `${name}${process.env.WHATSAPP_TEMPLATE_SUFFIX ?? ''}`,
      language: { code: 'en' },
      components: [{
        type: 'body',
        // Meta rejects parameters containing new lines or runs of spaces.
        parameters: parameters.map(text => ({ type: 'text', text: text.replace(/\s+/g, ' ').trim() })),
      }],
    },
  })
}

/** Checks Meta's X-Hub-Signature-256 header against the raw request body. */
export function isValidSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.META_APP_SECRET
  if (!secret) {
    console.error('META_APP_SECRET is not set: rejecting WhatsApp webhook')
    return false
  }
  if (!header) return false
  const expected = Buffer.from(
    'sha256=' + createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')
  )
  const received = Buffer.from(header)
  return expected.length === received.length && timingSafeEqual(expected, received)
}
