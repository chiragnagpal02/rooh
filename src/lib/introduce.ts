/** Set NEXT_PUBLIC_ROOH_WHATSAPP_NUMBER (digits only, with country code) to mention it. */
const ROOH_NUMBER = process.env.NEXT_PUBLIC_ROOH_WHATSAPP_NUMBER?.replace(/\D/g, '')

/** Opens the owner's own WhatsApp with an introduction ready to send. */
export function introductionLink(name: string, whatsapp: string): string {
  const from = ROOH_NUMBER ? ` from +${ROOH_NUMBER}` : ''
  const message =
    `Hi ${name} 🙏 I've set up something called Rooh to keep your stories and memories safe for me. ` +
    `You'll get a WhatsApp message${from}. Please reply YES to it, then send a voice note whenever you like, in any language. ` +
    `It's private, and it really is from me ❤️`
  return `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`
}
