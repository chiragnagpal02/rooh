import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { ACTIVITY_COOKIE, SERVER_IDLE_MS } from '@/lib/session'

/** When this session was opened, by whichever method (password, passkey, email link). */
function sessionStartedAt(accessToken: string | undefined): number {
  try {
    const payload = accessToken!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { amr } = JSON.parse(atob(payload)) as { amr?: { timestamp?: number }[] }
    return Math.max(0, ...(amr ?? []).map(entry => (entry.timestamp ?? 0) * 1000))
  } catch {
    return 0
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // Inactivity is enforced here as well as in the browser, so closing the tab
  // and coming back later does not reopen the archive.
  let signedIn = !!user
  let timedOut = false
  if (user) {
    const now = Date.now()
    const recorded = Number(request.cookies.get(ACTIVITY_COOKIE)?.value) || 0
    const signedInAt = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : 0
    // Safe to read: getUser() above has just had this token checked by Supabase.
    const { data: { session } } = await supabase.auth.getSession()
    const lastActive = Math.max(recorded, signedInAt, sessionStartedAt(session?.access_token))

    if (now - lastActive > SERVER_IDLE_MS) {
      await supabase.auth.signOut({ scope: 'local' })
      response.cookies.delete(ACTIVITY_COOKIE)
      signedIn = false
      timedOut = true
    } else {
      response.cookies.set(ACTIVITY_COOKIE, String(now), {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      })
    }
  }

  // Whatever is returned must carry the cookie changes made above.
  const withCookies = (next: NextResponse) => {
    response.cookies.getAll().forEach(cookie => next.cookies.set(cookie))
    return next
  }

  if (pathname.startsWith('/api/')) {
    return signedIn
      ? response
      : withCookies(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
  }

  if (pathname === '/login') {
    return signedIn
      ? withCookies(NextResponse.redirect(new URL('/dashboard', request.url)))
      : response
  }

  if (!signedIn) {
    const login = new URL('/login', request.url)
    if (timedOut) login.searchParams.set('reason', 'idle')
    return withCookies(NextResponse.redirect(login))
  }

  return response
}

export const config = {
  // Public endpoints (waitlist, WhatsApp webhook, cron) are left out on purpose.
  matcher: [
    '/dashboard/:path*',
    '/login',
    '/onboarding/:path*',
    '/api/add-loved-one',
    '/api/archive',
    '/api/prompt-history',
    '/api/react',
    '/api/recordings',
    '/api/seen',
    '/api/send-prompt',
    '/api/session',
    '/api/test-recording',
    '/api/welcome',
  ],
}
