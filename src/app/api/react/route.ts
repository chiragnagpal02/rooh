import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { firstName, getSessionAccount } from '@/lib/account'
import { sendWhatsAppTemplate } from '@/lib/whatsapp'

export async function GET(req: NextRequest) {
  const { account, error, status } = await getSessionAccount()
  if (!account) return NextResponse.json({ error, reactions: [] }, { status })

  const recording_id = req.nextUrl.searchParams.get('recording_id')
  if (!recording_id) return NextResponse.json({ reactions: [] })

  const { data: reactions } = await supabaseAdmin
    .from('reactions')
    .select('*')
    .eq('recording_id', recording_id)
    .eq('family_id', account.id)
    .order('created_at', { ascending: true })

  return NextResponse.json({ reactions: reactions || [] })
}

export async function POST(req: NextRequest) {
  try {
    const { account, error, status } = await getSessionAccount()
    if (!account) return NextResponse.json({ success: false, error }, { status })

    const { recording_id, emoji, message } = await req.json()
    const text = typeof message === 'string' ? message.trim().slice(0, 500) : ''
    if (typeof emoji !== 'string' || !emoji || emoji.length > 16) {
      return NextResponse.json({ success: false, error: 'Choose a reaction.' }, { status: 400 })
    }

    const { data: recording } = await supabaseAdmin
      .from('recordings')
      .select('id, parent_id')
      .eq('id', recording_id)
      .eq('family_id', account.id)
      .single()

    if (!recording) return NextResponse.json({ success: false, error: 'Recording not found' }, { status: 404 })

    const { data: reaction, error: insertError } = await supabaseAdmin
      .from('reactions')
      .insert({ recording_id: recording.id, family_id: account.id, emoji, message: text || null })
      .select()
      .single()

    if (insertError) {
      console.error('Reaction insert error:', insertError)
      return NextResponse.json({ success: false, error: 'Something went wrong' }, { status: 500 })
    }

    // Nothing is sent to someone who has replied STOP.
    let notified = false
    if (recording.parent_id) {
      const { data: person } = await supabaseAdmin
        .from('parents')
        .select('whatsapp, consent_status')
        .eq('id', recording.parent_id)
        .single()

      if (person?.consent_status === 'accepted') {
        notified = await sendWhatsAppTemplate(person.whatsapp, 'rooh_reaction', [
          firstName(account.adult_child_name),
          emoji,
          text || 'with love',
        ])
      }
    }

    return NextResponse.json({ success: true, reaction, notified })
  } catch (err) {
    console.error('React error:', err)
    return NextResponse.json({ success: false, error: 'Something went wrong' }, { status: 500 })
  }
}
