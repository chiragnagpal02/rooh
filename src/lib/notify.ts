import { Resend } from 'resend'
import { sendWhatsAppTemplate } from './whatsapp'
import { escapeHtml, firstName } from './account'

export interface NotifiableAccount {
  adult_child_name: string
  adult_child_email: string
  adult_child_whatsapp: string | null
  notify_whatsapp: boolean | null
  notify_email: boolean | null
}

/** Tells the account owner that someone recorded something new. */
export async function notifyOwner(account: NotifiableAccount, lovedOneName: string) {
  const them = firstName(lovedOneName) || 'Your loved one'
  const owner = firstName(account.adult_child_name)
  const results: { whatsapp?: string; email?: string } = {}

  if (account.notify_whatsapp && account.adult_child_whatsapp) {
    const sent = await sendWhatsAppTemplate(account.adult_child_whatsapp, 'rooh_notify_child', [owner, them])
    results.whatsapp = sent ? 'sent' : 'failed'
  } else {
    results.whatsapp = account.notify_whatsapp ? 'skipped: no number' : 'skipped: off'
  }

  if (account.notify_email) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY)
      const { error } = await resend.emails.send({
        from: 'Rooh <hello@rooh.family>',
        to: account.adult_child_email,
        subject: `${them} just recorded a memory for you 🙏`,
        html: getEmailHtml(escapeHtml(owner), escapeHtml(them)),
      })
      if (error) console.error('Email notify failed:', error)
      results.email = error ? 'failed' : 'sent'
    } catch (err) {
      console.error('Email notify error:', err)
      results.email = 'failed'
    }
  } else {
    results.email = 'skipped: off'
  }

  return results
}

function getEmailHtml(owner: string, them: string): string {
  return `
<!DOCTYPE html>
<html>
<body style="margin: 0; padding: 0; background: #FDF8F3; font-family: Georgia, serif;">
  <div style="max-width: 480px; margin: 40px auto; padding: 0 24px;">
    <div style="text-align: center; margin-bottom: 32px;">
      <p style="font-size: 28px; color: #1C1917; margin: 0; letter-spacing: 1px;">Rooh</p>
    </div>
    <div style="background: white; border: 0.5px solid #E8E0D5; border-radius: 16px; padding: 32px; text-align: center;">
      <div style="font-size: 32px; margin-bottom: 16px;">🙏</div>
      <h1 style="font-size: 22px; font-weight: 400; color: #1C1917; margin: 0 0 12px;">
        ${them} recorded a memory
      </h1>
      <p style="font-size: 15px; color: #57534E; line-height: 1.7; margin: 0 0 28px;">
        Hi ${owner}, ${them} just shared something with you on Rooh.
        Open your archive to listen to it.
      </p>
      <a href="https://rooh.family/dashboard"
        style="display: inline-block; padding: 14px 32px; background: #1C1917; color: #FDF8F3; text-decoration: none; border-radius: 10px; font-size: 15px; font-family: sans-serif;">
        Open your archive
      </a>
    </div>
    <p style="text-align: center; font-size: 12px; color: #A8A29E; margin-top: 24px; font-family: sans-serif;">
      You're receiving this because you set up notifications in Rooh.
      <a href="https://rooh.family/dashboard" style="color: #A8A29E;">Manage settings</a>
    </p>
  </div>
</body>
</html>
  `
}
