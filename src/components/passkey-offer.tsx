'use client'

import { useEffect, useState } from 'react'
import { createSupabaseBrowser } from '@/lib/supabase'
import { closeOffer, deviceSupportsPasskeys, offerWasClosed, passkeyErrorMessage } from '@/lib/passkeys'

/** Offered once per device, to people who have not set up a passkey anywhere. */
export default function PasskeyOffer() {
  const [visible, setVisible] = useState(false)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function decide() {
      if (offerWasClosed() || !(await deviceSupportsPasskeys())) return
      // Also fails, and so stays hidden, when passkeys are switched off in Supabase.
      const { data, error } = await createSupabaseBrowser().auth.passkey.list()
      if (!cancelled && !error && data?.length === 0) setVisible(true)
    }
    decide()
    return () => { cancelled = true }
  }, [])

  function close() {
    closeOffer()
    setVisible(false)
  }

  async function turnOn() {
    setWorking(true)
    setError('')
    const { error } = await createSupabaseBrowser().auth.registerPasskey()
    setWorking(false)
    if (error) setError(passkeyErrorMessage(error))
    else close()
  }

  if (!visible) return null

  return (
    <div
      className="sheet-backdrop"
      style={{ position: 'fixed', inset: 0, zIndex: 900, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}
    >
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="passkey-title"
        style={{ background: '#FFF9F4', borderRadius: '16px', padding: '28px', width: '100%', maxWidth: '380px', textAlign: 'center' }}
      >
        <h2 id="passkey-title" style={{ fontFamily: 'Georgia, serif', fontSize: '22px', fontWeight: 400, color: '#1C1917', margin: '0 0 8px' }}>
          Sign in faster next time
        </h2>
        <p style={{ fontSize: '14px', color: '#78716C', margin: '0 0 20px', lineHeight: 1.6 }}>
          Use Face ID, your fingerprint or your screen lock instead of your password. Your face and fingerprint never leave your device.
        </p>
        {error && <p role="alert" style={{ fontSize: '13px', color: '#DC2626', margin: '0 0 12px' }}>{error}</p>}
        <button
          onClick={turnOn}
          disabled={working}
          style={{ width: '100%', padding: '14px', background: '#1C1917', color: '#FDF8F3', border: 'none', borderRadius: '10px', fontSize: '15px', fontWeight: 500, cursor: 'pointer', opacity: working ? 0.6 : 1 }}
        >
          {working ? 'Setting up...' : 'Turn on'}
        </button>
        <button
          onClick={close}
          disabled={working}
          style={{ width: '100%', padding: '12px', marginTop: '6px', background: 'none', color: '#78716C', border: 'none', fontSize: '14px', cursor: 'pointer' }}
        >
          Not now
        </button>
      </div>
    </div>
  )
}
