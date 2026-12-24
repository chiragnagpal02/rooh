import { createSupabaseServer } from './supabase-server'
import { supabaseAdmin } from './supabase-admin'

// Database names predate the "anyone you love" change: a `families` row is an
// account, a `parents` row is a loved one, and `adult_child_*` is the owner.
export interface Account {
  id: string
  adult_child_email: string
  adult_child_name: string
}

/** The signed-in user's account. Never take the account from the request itself. */
export async function getSessionAccount(): Promise<
  { account: Account; error?: never; status?: never } |
  { account?: never; error: string; status: 401 | 404 }
> {
  const supabase = await createSupabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) return { error: 'Unauthorized', status: 401 }

  const { data: account } = await supabaseAdmin
    .from('families')
    .select('*')
    .eq('adult_child_email', user.email)
    .single()

  if (!account) return { error: 'Account not found', status: 404 }
  return { account }
}

export const isProduction =
  process.env.VERCEL_ENV === 'production' || process.env.NEXT_PUBLIC_ENV === 'production'

export function firstName(name: string | null | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] || ''
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
