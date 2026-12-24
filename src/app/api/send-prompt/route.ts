import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { firstName, getSessionAccount } from '@/lib/account'
import { sendWhatsAppTemplate } from '@/lib/whatsapp'

export async function POST(req: NextRequest) {
  try {
    const { account, error, status } = await getSessionAccount()
    if (!account) return NextResponse.json({ success: false, error }, { status })

    const { prompt, loved_one_ids } = await req.json()
    const text = typeof prompt === 'string' ? prompt.trim() : ''

    if (!text || text.length > 900) {
      return NextResponse.json({ success: false, error: 'Write a question of up to 900 characters.' }, { status: 400 })
    }
    if (!Array.isArray(loved_one_ids) || loved_one_ids.length === 0) {
      return NextResponse.json({ success: false, error: 'Choose who to send this to.' }, { status: 400 })
    }

    // Limited to this account, and to people who have said yes.
    const { data: people } = await supabaseAdmin
      .from('parents')
      .select('id, name, whatsapp')
      .eq('family_id', account.id)
      .eq('consent_status', 'accepted')
      .in('id', loved_one_ids)

    if (!people || people.length === 0) {
      return NextResponse.json({ success: false, error: 'They need to reply YES to Rooh on WhatsApp first.' }, { status: 409 })
    }

    const sentTo: string[] = []
    const failed: string[] = []

    for (const person of people) {
      const sent = await sendWhatsAppTemplate(person.whatsapp, 'rooh_prompt', [firstName(person.name), text])
      if (!sent) {
        failed.push(person.name)
        continue
      }
      sentTo.push(person.name)
      await supabaseAdmin.from('prompt_log').insert({
        family_id: account.id,
        parent_id: person.id,
        prompt_text: text,
        prompt_category: 'manual',
      })
    }

    if (sentTo.length === 0) {
      return NextResponse.json({ success: false, error: 'WhatsApp could not send this. Please try again.' }, { status: 502 })
    }
    return NextResponse.json({ success: true, sentTo, failed })
  } catch (err) {
    console.error('Send prompt error:', err)
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
