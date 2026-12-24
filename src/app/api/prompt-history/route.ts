import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { getSessionAccount } from '@/lib/account'

export async function GET() {
  const { account, error, status } = await getSessionAccount()
  if (!account) return NextResponse.json({ error, prompts: [] }, { status })

  const { data: prompts } = await supabaseAdmin
    .from('prompt_log')
    .select('*')
    .eq('family_id', account.id)
    .order('sent_at', { ascending: false })
    .limit(20)

  return NextResponse.json({ prompts: prompts || [] })
}
