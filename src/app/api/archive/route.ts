import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { getSessionAccount } from '@/lib/account'

/** Renames the archive. An empty name goes back to the default. */
export async function PATCH(req: NextRequest) {
  try {
    const { account, error, status } = await getSessionAccount()
    if (!account) return NextResponse.json({ error }, { status })

    const { name } = await req.json()
    const archiveName = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : ''
    if ([...archiveName].length > 50) {
      return NextResponse.json({ error: 'Keep the name to 50 characters or fewer.' }, { status: 400 })
    }

    const { error: updateError } = await supabaseAdmin
      .from('families')
      .update({ archive_name: archiveName || null })
      .eq('id', account.id)
    if (updateError) throw updateError

    return NextResponse.json({ archiveName: archiveName || null })
  } catch (err) {
    console.error('Archive rename error:', err)
    return NextResponse.json({ error: "Couldn't save the name. Please try again." }, { status: 500 })
  }
}
