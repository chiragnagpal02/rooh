import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { firstName, getSessionAccount } from '@/lib/account'
import { sendWhatsAppTemplate } from '@/lib/whatsapp'

/** Resends the welcome message to someone who has not replied YES yet. */
export async function POST(req: NextRequest) {
  try {
    const { account, error, status } = await getSessionAccount()
    if (!account) return NextResponse.json({ error }, { status })

    const { loved_one_id } = await req.json()

    const { data: lovedOne } = await supabaseAdmin
      .from('parents')
      .select('name, whatsapp, consent_status')
      .eq('id', loved_one_id)
      .eq('family_id', account.id)
      .single()

    if (!lovedOne) return NextResponse.json({ error: 'Person not found' }, { status: 404 })
    if (lovedOne.consent_status !== 'pending') {
      return NextResponse.json({ error: 'They have already replied.' }, { status: 409 })
    }

    const sent = await sendWhatsAppTemplate(lovedOne.whatsapp, 'rooh_welcome', [
      firstName(lovedOne.name),
      firstName(account.adult_child_name),
    ])
    if (!sent) return NextResponse.json({ error: 'WhatsApp could not send the message.' }, { status: 502 })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Welcome message error:', err)
    return NextResponse.json({ error: 'Failed to send' }, { status: 500 })
  }
}
