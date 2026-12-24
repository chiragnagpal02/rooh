'use client'

import { useState } from 'react'
import { ConsentStatus, LovedOne } from '@/types'
import { introductionLink } from '@/lib/introduce'
import { RELATIONSHIPS, relationshipLabel } from '@/lib/relationships'

interface Props {
  lovedOnes: LovedOne[]
  ownerName: string
  onLovedOneAdded: (lovedOne: LovedOne) => void
}

const AVATAR_COLORS = [
  { bg: '#E1F5EE', color: '#085041' },
  { bg: '#EEEDFE', color: '#3C3489' },
  { bg: '#FAEEDA', color: '#633806' },
  { bg: '#FAECE7', color: '#712B13' },
]

const STATUS: Record<ConsentStatus, { label: string; detail: string; bg: string; color: string }> = {
  pending: { label: 'Waiting for YES', detail: 'Nothing is saved until they reply YES', bg: '#FAEEDA', color: '#633806' },
  accepted: { label: 'Active', detail: 'WhatsApp connected', bg: '#E1F5EE', color: '#085041' },
  stopped: { label: 'Stopped', detail: 'They replied STOP. Saved memories are kept', bg: '#F1EFE8', color: '#444441' },
}

export default function PeopleView({ lovedOnes, ownerName, onLovedOneAdded }: Props) {
  const [showModal, setShowModal] = useState(false)
  const [name, setName] = useState('')
  const [relationship, setRelationship] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [whatsapp, setWhatsapp] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [added, setAdded] = useState<{ name: string; welcomeSent: boolean } | null>(null)
  const [resend, setResend] = useState<Record<string, 'sending' | 'sent' | 'failed'>>({})

  const canSubmit = !!name.trim() && !!whatsapp.trim() && !!relationship && confirmed && !submitting

  async function handleResend(id: string) {
    setResend(prev => ({ ...prev, [id]: 'sending' }))
    try {
      const res = await fetch('/api/welcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loved_one_id: id })
      })
      setResend(prev => ({ ...prev, [id]: res.ok ? 'sent' : 'failed' }))
    } catch {
      setResend(prev => ({ ...prev, [id]: 'failed' }))
    }
  }

  async function handleAdd() {
    if (!canSubmit) return
    setSubmitting(true)
    setError('')

    try {
      const res = await fetch('/api/add-loved-one', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          whatsapp,
          relationship,
          confirmed,
        })
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.')
        setSubmitting(false)
        return
      }

      onLovedOneAdded(data.lovedOne)
      setAdded({ name: name.trim().split(' ')[0], welcomeSent: data.welcomeSent })
      closeModal()
      setSubmitting(false)
    } catch {
      setError('Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  function closeModal() {
    setShowModal(false)
    setName('')
    setWhatsapp('')
    setRelationship('')
    setConfirmed(false)
    setError('')
  }

  const inputStyle: React.CSSProperties = {
    padding: '12px 14px',
    fontSize: '14px',
    border: '0.5px solid #E8E0D5',
    borderRadius: '10px',
    background: '#FFF9F4',
    color: '#1C1917',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

      {/* Success banner */}
      {added && (
        <div style={{ background: '#F0FAF6', border: '0.5px solid #9FE1CB', borderRadius: '12px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '16px' }}>🙏</span>
          <p style={{ fontSize: '13px', color: '#085041', margin: 0 }}>
            {added.welcomeSent
              ? `${added.name} has been added. We've sent them a welcome message, and they can start once they reply YES.`
              : `${added.name} has been added, but WhatsApp couldn't deliver the welcome message. You can send it again below.`}
          </p>
          <button onClick={() => setAdded(null)} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#9FE1CB', fontSize: '18px', cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
        </div>
      )}

      {/* People */}
      <div style={{ background: 'white', border: '0.5px solid #E8E0D5', borderRadius: '16px', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '0.5px solid #F5F0EA' }}>
          <p style={{ fontSize: '14px', fontWeight: 500, color: '#1C1917', margin: 0 }}>People you love</p>
        </div>

        {lovedOnes.length === 0 && (
          <p style={{ padding: '20px', fontSize: '13px', color: '#78716C', margin: 0, lineHeight: 1.6 }}>
            Nobody here yet. Add the first person whose stories you want to keep, {ownerName.split(' ')[0]}.
          </p>
        )}

        {lovedOnes.map((person, i) => {
          const status = STATUS[person.consent_status]
          const relation = relationshipLabel(person.relationship)
          const avatarStyle = AVATAR_COLORS[i % AVATAR_COLORS.length]
          return (
            <div
              key={person.id}
              style={{
                padding: '16px 20px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '14px',
                borderBottom: i < lovedOnes.length - 1 ? '0.5px solid #F5F0EA' : 'none'
              }}
            >
              <div style={{
                width: '40px', height: '40px', borderRadius: '50%',
                background: avatarStyle.bg, display: 'flex', alignItems: 'center',
                justifyContent: 'center', fontSize: '15px', fontFamily: 'Georgia, serif',
                color: avatarStyle.color, fontWeight: 500, flexShrink: 0
              }}>
                {person.name.charAt(0)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: '14px', fontWeight: 500, color: '#1C1917', margin: '0 0 2px' }}>{person.name}
                  {relation && <span style={{ fontWeight: 400, color: '#78716C' }}> · {relation}</span>}
                </p>
                <p style={{ fontSize: '12px', color: '#A8A29E', margin: 0 }}>+{person.whatsapp}</p>
                <p style={{ fontSize: '12px', color: '#78716C', margin: '2px 0 0', lineHeight: 1.5 }}>{status.detail}</p>
                {person.consent_status === 'pending' && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
                  <a
                    href={introductionLink(person.name, person.whatsapp)}
                    target="_blank"
                    rel="noopener"
                    style={{ display: 'inline-flex', alignItems: 'center', minHeight: '40px', padding: '0 14px', borderRadius: '20px', background: '#1D9E75', color: 'white', fontSize: '13px', fontWeight: 500, textDecoration: 'none' }}
                  >
                    Tell them about Rooh
                  </a>
                  <button
                    onClick={() => handleResend(person.id)}
                    disabled={resend[person.id] === 'sending' || resend[person.id] === 'sent'}
                    style={{ minHeight: '40px', padding: '0 14px', borderRadius: '20px', background: 'white', border: '0.5px solid #D6CEC4', fontSize: '13px', color: '#57534E', cursor: 'pointer' }}
                  >
                    {resend[person.id] === 'sending' ? 'Sending...'
                      : resend[person.id] === 'sent' ? 'Welcome message sent ✓'
                        : resend[person.id] === 'failed' ? "Couldn't send. Try again"
                          : 'Resend welcome'}
                  </button>
                  </div>
                )}
              </div>
              <span style={{ fontSize: '11px', padding: '3px 10px', borderRadius: '20px', background: status.bg, color: status.color, flexShrink: 0 }}>
                {status.label}
              </span>
            </div>
          )
        })}

        {/* Add button */}
        <div style={{ padding: '12px 20px', borderTop: '0.5px solid #F5F0EA' }}>
          <button
            onClick={() => setShowModal(true)}
            style={{
              width: '100%', padding: '10px', border: '0.5px dashed #D6CEC4',
              borderRadius: '10px', background: 'transparent', color: '#78716C',
              fontSize: '13px', cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center', gap: '6px'
            }}
          >
            <span style={{ fontSize: '16px', lineHeight: 1 }}>+</span> Add someone you love
          </button>
        </div>
      </div>

      {/* Invite a sibling — coming soon */}
      <div style={{ background: '#FFF9F4', border: '0.5px solid #E8E0D5', borderRadius: '16px', padding: '20px', textAlign: 'center' }}>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: '16px', color: '#1C1917', margin: '0 0 8px' }}>Invite a sibling</p>
        <p style={{ fontSize: '13px', color: '#78716C', margin: '0 0 16px', lineHeight: 1.6 }}>
          Share this archive with your brother or sister so they can read and listen too.
        </p>
        <button style={{ padding: '10px 20px', background: 'white', color: '#1C1917', border: '0.5px solid #E8E0D5', borderRadius: '8px', fontSize: '13px', cursor: 'not-allowed', opacity: 0.6 }}>
          Coming soon
        </button>
      </div>

      {/* Add modal */}
      {showModal && (
        <div
          className="sheet-backdrop"
          onClick={closeModal}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
            zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '24px'
          }}
        >
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            onClick={e => e.stopPropagation()}
            style={{
              background: '#FFF9F4', border: '0.5px solid #E8E0D5', borderRadius: '16px',
              padding: '28px', width: '100%', maxWidth: '400px'
            }}
          >
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '20px', fontWeight: 400, color: '#1C1917', margin: '0 0 6px' }}>
              Add someone you love
            </h2>
            <p style={{ fontSize: '13px', color: '#78716C', margin: '0 0 24px', lineHeight: 1.6 }}>
              They&apos;ll get a welcome message on WhatsApp, and can start sending voice notes once they reply YES.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '13px', color: '#78716C', display: 'block', marginBottom: '6px' }}>Their name</label>
                <input
                  type="text"
                  placeholder="e.g. Papa, Nani, Rahul"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  style={inputStyle}
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="relationship" style={{ fontSize: '13px', color: '#78716C', display: 'block', marginBottom: '6px' }}>They are your...</label>
                <select id="relationship" value={relationship} onChange={e => setRelationship(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
                  <option value="">Choose one</option>
                  {RELATIONSHIPS.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '13px', color: '#78716C', display: 'block', marginBottom: '6px' }}>Their WhatsApp number</label>
                <input
                  type="tel"
                  placeholder="e.g. 919876543210"
                  value={whatsapp}
                  onChange={e => setWhatsapp(e.target.value)}
                  style={inputStyle}
                />
                <p style={{ fontSize: '12px', color: '#A8A29E', margin: '6px 0 0' }}>
                  Include country code without "+". e.g. 91 for India, 65 for Singapore.
                </p>
              </div>

              <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', color: '#57534E', lineHeight: 1.5, cursor: 'pointer' }}>
                <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} style={{ marginTop: '3px', accentColor: '#1D9E75' }} />
                They&apos;re an adult, and they know I&apos;m adding them to Rooh.
              </label>

              {error && (
                <p style={{ fontSize: '13px', color: '#DC2626', margin: 0 }}>{error}</p>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                <button
                  onClick={closeModal}
                  style={{ padding: '12px 20px', background: 'transparent', color: '#78716C', border: '0.5px solid #D6CEC4', borderRadius: '10px', fontSize: '14px', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleAdd}
                  disabled={!canSubmit}
                  style={{
                    flex: 1, padding: '12px', background: '#1C1917', color: '#FDF8F3',
                    border: 'none', borderRadius: '10px', fontSize: '14px', fontWeight: 500,
                    cursor: canSubmit ? 'pointer' : 'not-allowed',
                    opacity: canSubmit ? 1 : 0.5
                  }}
                >
                  {submitting ? 'Adding...' : 'Add & send welcome'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}