import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { firstName, getSessionAccount } from '@/lib/account'
import { isRelationship } from '@/lib/relationships'
import { sendWhatsAppTemplate } from '@/lib/whatsapp'

export async function POST(req: NextRequest) {
  try {
    const { account, error, status } = await getSessionAccount()
    if (!account) return NextResponse.json({ error }, { status })

    const body = await req.json()
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const whatsapp = String(body.whatsapp ?? '').replace(/\D/g, '')

    if (!name || whatsapp.length < 8 || whatsapp.length > 15) {
      return NextResponse.json({ error: 'Please enter a name and a full WhatsApp number.' }, { status: 400 })
    }
    if (body.relationship != null && !isRelationship(body.relationship)) {
      return NextResponse.json({ error: 'Please choose a relationship from the list.' }, { status: 400 })
    }
    if (body.confirmed !== true) {
      return NextResponse.json({ error: "Please confirm they're an adult and know you're adding them." }, { status: 400 })
    }

    const { data: lovedOne, error: insertError } = await supabaseAdmin
      .from('parents')
      .insert({
        family_id: account.id,
        name,
        whatsapp,
        relationship: body.relationship ?? null,
      })
      .select()
      .single()

    if (insertError) {
      if (insertError.code === '23505') {
        return NextResponse.json({ error: 'This WhatsApp number is already connected to an archive.' }, { status: 409 })
      }
      console.error('Insert error:', insertError)
      return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
    }

    // They are added even if the message fails; the owner can resend it.
    const welcomeSent = await sendWhatsAppTemplate(whatsapp, 'rooh_welcome', [
      firstName(name),
      firstName(account.adult_child_name),
    ])

    return NextResponse.json({ lovedOne, welcomeSent })
  } catch (err) {
    console.error('Add loved one error:', err)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
