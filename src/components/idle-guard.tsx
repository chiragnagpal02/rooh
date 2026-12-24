'use client'

import { useEffect, useRef, useState } from 'react'
import { createSupabaseBrowser } from '@/lib/supabase'
import { IDLE_MINUTES } from '@/lib/session'

const LIMIT = IDLE_MINUTES * 60_000
const WARNING = 60_000
const STORAGE_KEY = 'rooh:last-active'

/** Signs out after a period without activity, across all open tabs. */
export default function IdleGuard() {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const [locked, setLocked] = useState(false)
  const markActive = useRef<() => void>(() => {})

  useEffect(() => {
    const supabase = createSupabaseBrowser()
    let lastActive = Date.now()
    let lastPing = Date.now()
    let leaving = false

    const read = () => {
      try {
        return Math.max(lastActive, Number(localStorage.getItem(STORAGE_KEY)) || 0)
      } catch {
        return lastActive
      }
    }

    const leave = async (reason: string) => {
      if (leaving) return
      leaving = true
      // Cover the archive at once; signing out can take a moment on a slow connection.
      setLocked(true)
      await Promise.race([
        supabase.auth.signOut({ scope: 'local' }).catch(() => {}),
        new Promise(resolve => setTimeout(resolve, 3000)),
      ])
      window.location.replace(`/login${reason}`)
    }

    const check = () => {
      const idle = Date.now() - read()
      if (idle >= LIMIT) leave('?reason=idle')
      else setSecondsLeft(idle >= LIMIT - WARNING ? Math.ceil((LIMIT - idle) / 1000) : null)
    }

    const active = () => {
      const now = Date.now()
      // A phone waking up can deliver a tap before the timer has run.
      if (leaving) return
      if (now - read() >= LIMIT) return void leave('?reason=idle')
      if (now - lastActive < 1000) return
      lastActive = now
      try { localStorage.setItem(STORAGE_KEY, String(now)) } catch {}
      setSecondsLeft(null)
      if (now - lastPing > 60_000) {
        lastPing = now
        fetch('/api/session', { method: 'POST' })
          .then(res => { if (res.status === 401) leave('?reason=idle') })
          .catch(() => {})
      }
    }
    markActive.current = active

    try { localStorage.setItem(STORAGE_KEY, String(lastActive)) } catch {}

    // `timeupdate` counts listening to a memory as activity.
    const events = ['pointerdown', 'keydown', 'scroll', 'timeupdate']
    events.forEach(e => document.addEventListener(e, active, { capture: true, passive: true }))
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    const timer = setInterval(check, 1000)

    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') leave('')
    })

    return () => {
      events.forEach(e => document.removeEventListener(e, active, { capture: true }))
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
      clearInterval(timer)
      subscription.unsubscribe()
    }
  }, [])

  if (locked) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 5000, background: '#FDF8F3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ fontSize: '14px', color: '#78716C' }}>Signing out...</p>
      </div>
    )
  }

  if (secondsLeft === null) return null

  return (
    <div
      className="sheet-backdrop"
      style={{ position: 'fixed', inset: 0, zIndex: 4000, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}
    >
      <div
        className="sheet"
        role="alertdialog"
        aria-labelledby="idle-title"
        style={{ background: '#FFF9F4', borderRadius: '16px', padding: '28px', width: '100%', maxWidth: '380px', textAlign: 'center' }}
      >
        <h2 id="idle-title" style={{ fontFamily: 'Georgia, serif', fontSize: '20px', fontWeight: 400, color: '#1C1917', margin: '0 0 8px' }}>
          Are you still there?
        </h2>
        <p style={{ fontSize: '14px', color: '#78716C', margin: '0 0 20px', lineHeight: 1.6 }}>
          To keep your archive private, we&apos;ll sign you out in {secondsLeft} seconds.
        </p>
        <button
          autoFocus
          onClick={() => markActive.current()}
          style={{ width: '100%', padding: '14px', background: '#1C1917', color: '#FDF8F3', border: 'none', borderRadius: '10px', fontSize: '15px', fontWeight: 500, cursor: 'pointer' }}
        >
          Stay signed in
        </button>
      </div>
    </div>
  )
}
