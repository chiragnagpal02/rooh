'use client'

import { useCallback, useEffect, useState } from 'react'
import { createSupabaseBrowser } from '@/lib/supabase'
import { deviceSupportsPasskeys, passkeyErrorMessage } from '@/lib/passkeys'

interface Passkey {
  id: string
  friendly_name?: string
  created_at: string
  last_used_at?: string
}

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export default function PasskeySettings() {
  // Null until loaded, or when passkeys are switched off.
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null)
  const [supported, setSupported] = useState(false)
  const [working, setWorking] = useState(false)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await createSupabaseBrowser().auth.passkey.list()
    if (!error) setPasskeys(data as Passkey[])
  }, [])

  useEffect(() => {
    deviceSupportsPasskeys().then(setSupported)
    createSupabaseBrowser().auth.passkey.list().then(({ data, error }) => {
      if (!error) setPasskeys(data as Passkey[])
    })
  }, [])

  async function add() {
    setWorking(true)
    setError('')
    const { error } = await createSupabaseBrowser().auth.registerPasskey()
    if (error) setError(passkeyErrorMessage(error))
    else await load()
    setWorking(false)
  }

  async function remove(passkeyId: string) {
    setWorking(true)
    setError('')
    const { error } = await createSupabaseBrowser().auth.passkey.delete({ passkeyId })
    if (error) setError("Couldn't remove it. Please try again.")
    else await load()
    setConfirming(null)
    setWorking(false)
  }

  if (!passkeys || (!supported && passkeys.length === 0)) return null

  const linkStyle: React.CSSProperties = { background: 'none', border: 'none', padding: '0 4px', fontSize: '13px', cursor: 'pointer' }

  return (
    <div style={{ background: 'white', border: '0.5px solid #E8E0D5', borderRadius: '16px', padding: '16px 20px' }}>
      <p style={{ fontSize: '14px', fontWeight: 500, color: '#1C1917', margin: '0 0 4px' }}>Face ID or fingerprint</p>
      <p style={{ fontSize: '12px', color: '#78716C', margin: '0 0 12px', lineHeight: 1.6 }}>
        Sign in without your password. Anyone who can unlock your phone may be able to use it, so only turn it on for devices that are yours.
      </p>

      {passkeys.map(passkey => (
        <div key={passkey.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0', borderTop: '0.5px solid #F5F0EA' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: '14px', color: '#1C1917', margin: '0 0 2px' }}>{passkey.friendly_name || 'Saved device'}</p>
            <p style={{ fontSize: '12px', color: '#78716C', margin: 0 }}>
              {passkey.last_used_at ? `Last used ${formatDate(passkey.last_used_at)}` : `Added ${formatDate(passkey.created_at)}`}
            </p>
          </div>
          {confirming === passkey.id ? (
            <>
              <button onClick={() => remove(passkey.id)} disabled={working} style={{ ...linkStyle, color: '#DC2626', fontWeight: 500 }}>Remove</button>
              <button onClick={() => setConfirming(null)} disabled={working} style={{ ...linkStyle, color: '#78716C' }}>Keep</button>
            </>
          ) : (
            <button onClick={() => setConfirming(passkey.id)} style={{ ...linkStyle, color: '#78716C' }}>Remove</button>
          )}
        </div>
      ))}

      {error && <p role="alert" style={{ fontSize: '13px', color: '#DC2626', margin: '8px 0' }}>{error}</p>}

      {supported && (
        <button
          onClick={add}
          disabled={working}
          style={{ marginTop: '8px', padding: '10px 16px', background: 'white', color: '#1C1917', border: '0.5px solid #D6CEC4', borderRadius: '10px', fontSize: '13px', cursor: 'pointer', opacity: working ? 0.6 : 1 }}
        >
          {working ? 'One moment...' : passkeys.length > 0 ? 'Add this device' : 'Turn on for this device'}
        </button>
      )}
    </div>
  )
}
