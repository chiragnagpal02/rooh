"use client";

import { useState, useEffect } from "react";
import { createSupabaseBrowser } from "@/lib/supabase";
import { pickQuestion } from "@/lib/prompts";
import { LovedOne } from "@/types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIMEZONES = [
  { label: "India (IST)", value: "Asia/Kolkata" },
  { label: "Singapore (SGT)", value: "Asia/Singapore" },
  { label: "UAE (GST)", value: "Asia/Dubai" },
  { label: "UK (GMT)", value: "Europe/London" },
  { label: "US East (EST)", value: "America/New_York" },
  { label: "US West (PST)", value: "America/Los_Angeles" },
  { label: "Australia (AEST)", value: "Australia/Sydney" },
];
const FREQUENCIES = ["Every week", "Every 2 weeks", "Every month"];
const TIMES = [
  "7:00 AM", "8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
  "6:00 PM", "7:00 PM", "8:00 PM",
];

interface Props {
  userEmail: string;
  lovedOnes: LovedOne[];
}

function getNextSendDate(day: string, frequency: string): string {
  const dayMap: Record<string, number> = {
    Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0
  }
  const targetDay = dayMap[day]
  const today = new Date()
  const todayDay = today.getDay()
  let daysUntil = (targetDay - todayDay + 7) % 7
  if (daysUntil === 0) daysUntil = 7 // next occurrence, not today

  if (frequency === 'Every 2 weeks') daysUntil = daysUntil <= 7 ? daysUntil : daysUntil + 7
  if (frequency === 'Every month') daysUntil = daysUntil <= 7 ? daysUntil + 21 : daysUntil + 14

  const next = new Date(today)
  next.setDate(today.getDate() + daysUntil)
  return next.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
}

export default function PromptsView({ userEmail, lovedOnes }: Props) {
  const supabase = createSupabaseBrowser()

  const [activeTab, setActiveTab] = useState<"next" | "schedule" | "history">("next")
  const [selectedDay, setSelectedDay] = useState("Sun")
  const [selectedTime, setSelectedTime] = useState("9:00 AM")
  const [selectedFreq, setSelectedFreq] = useState("Every week")
  const [selectedTz, setSelectedTz] = useState("Asia/Kolkata")
  const [paused, setPaused] = useState(false)
  const [scheduleExists, setScheduleExists] = useState(false)
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'error' | null>(null)
  const [loadingSchedule, setLoadingSchedule] = useState(true)

  const [editing, setEditing] = useState(false)

  const canReceive = lovedOnes.filter(p => p.consent_status === "accepted")
  const [selectedIds, setSelectedIds] = useState<string[]>(
    canReceive.length > 0 ? [canReceive[0].id] : []
  )
  const selected = canReceive.filter(p => selectedIds.includes(p.id))
  const selectedNames = selected.map(p => p.name.split(" ")[0]).join(", ")
  const [customised, setCustomised] = useState(false)
  const [promptText, setPromptText] = useState(
    "What is a memory from your childhood that still makes you smile?"
  )
  const nameById = Object.fromEntries(lovedOnes.map(p => [p.id, p.name.split(" ")[0]]))
  const [sending, setSending] = useState(false)
  const [sendStatus, setSendStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const [history, setHistory] = useState<Array<{
    id: string; parent_id: string | null; prompt_text: string; sent_at: string; prompt_category: string;
  }>>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  useEffect(() => { fetchSchedule() }, [])
  useEffect(() => { if (activeTab === "history") fetchHistory() }, [activeTab])

  async function fetchSchedule() {
    setLoadingSchedule(true)
    const { data } = await supabase
      .from('families')
      .select('prompt_schedule, prompt_schedule_paused')
      .eq('adult_child_email', userEmail)
      .single()

    if (data?.prompt_schedule) {
      const s = data.prompt_schedule
      setSelectedDay(s.day || 'Sun')
      setSelectedTime(s.time || '9:00 AM')
      setSelectedFreq(s.frequency || 'Every week')
      setSelectedTz(s.timezone || 'Asia/Kolkata')
      setScheduleExists(true)
    }
    setPaused(data?.prompt_schedule_paused ?? false)
    setLoadingSchedule(false)
  }

  async function handleSaveSchedule() {
    setSavingSchedule(true)
    setSaveStatus(null)
    const { error } = await supabase
      .from('families')
      .update({
        prompt_schedule: {
          day: selectedDay,
          time: selectedTime,
          frequency: selectedFreq,
          timezone: selectedTz,
        },
        prompt_schedule_paused: false,
      })
      .eq('adult_child_email', userEmail)

    if (error) {
      setSaveStatus('error')
    } else {
      setSaveStatus('saved')
      setScheduleExists(true)
      setPaused(false)
      setTimeout(() => setSaveStatus(null), 3000)
    }
    setSavingSchedule(false)
  }

  async function handleTogglePause() {
    const newPaused = !paused
    setPaused(newPaused)
    await supabase
      .from('families')
      .update({ prompt_schedule_paused: newPaused })
      .eq('adult_child_email', userEmail)
  }

  async function handleDeleteSchedule() {
    await supabase
      .from('families')
      .update({ prompt_schedule: null, prompt_schedule_paused: false })
      .eq('adult_child_email', userEmail)
    setScheduleExists(false)
    setPaused(false)
    setSelectedDay('Sun')
    setSelectedTime('9:00 AM')
    setSelectedFreq('Every week')
    setSelectedTz('Asia/Kolkata')
  }

  async function fetchHistory() {
    setHistoryLoading(true)
    const res = await fetch(`/api/prompt-history`)
    const data = await res.json()
    if (data.prompts) setHistory(data.prompts)
    setHistoryLoading(false)
  }

  function suggestFor(ids: string[]) {
    const relationships = canReceive.filter(p => ids.includes(p.id)).map(p => p.relationship)
    setPromptText(current => pickQuestion(relationships, [current]))
    setCustomised(false)
    setEditing(false)
  }

  async function handleSendPrompt() {
    setSending(true)
    setSendStatus(null)
    try {
      const res = await fetch("/api/send-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptText, loved_one_ids: selected.map(p => p.id) }),
      })
      const data = await res.json()
      if (!data.success) {
        setSendStatus({ ok: false, text: data.error || "Failed to send. Please try again." })
      } else if (data.failed.length > 0) {
        setSendStatus({ ok: false, text: `Sent to ${data.sentTo.join(", ")}, but not to ${data.failed.join(", ")}.` })
      } else {
        setSendStatus({ ok: true, text: `Sent to ${data.sentTo.join(", ")} ✓` })
      }
    } catch {
      setSendStatus({ ok: false, text: "Failed to send. Please try again." })
    } finally {
      setSending(false)
    }
  }

  function togglePerson(id: string) {
    const next = selectedIds.includes(id)
      ? selectedIds.filter(x => x !== id)
      : [...selectedIds, id]
    setSelectedIds(next)
    // Never leave a parent's question on screen for a friend, unless they wrote it.
    if (!customised) suggestFor(next)
  }

  const inputStyle = {
    fontSize: "13px", color: "#1C1917", background: "#FDF8F3",
    border: "0.5px solid #E8E0D5", borderRadius: "8px",
    padding: "8px 12px", width: "100%", outline: "none",
  } as React.CSSProperties

  const nextSendDate = scheduleExists && !paused
    ? getNextSendDate(selectedDay, selectedFreq)
    : null

  return (
    <div>
      {/* Tabs */}
      <div className="tab-row" style={{ display: "flex", gap: "0", marginBottom: "24px", borderBottom: "0.5px solid #E8E0D5" }}>
        {(["next", "schedule", "history"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: "8px 16px", fontSize: "13px",
              color: activeTab === tab ? "#1C1917" : "#78716C",
              cursor: "pointer", background: "none", border: "none",
              borderBottom: activeTab === tab ? "2px solid #1C1917" : "2px solid transparent",
              fontWeight: activeTab === tab ? 500 : 400, marginBottom: "-0.5px",
            }}
          >
            {tab === "next" ? "Next prompt" : tab === "schedule" ? "Schedule" : "History"}
          </button>
        ))}
      </div>

      {/* Next prompt tab */}
      {activeTab === "next" && (
        <div>
          <div style={{ background: "white", border: "0.5px solid #E8E0D5", borderRadius: "16px", padding: "24px", marginBottom: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
              <div>
                <p style={{ fontSize: "11px", fontWeight: 500, color: "#A8A29E", textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 4px" }}>
                  {scheduleExists && !paused
                    ? `Scheduled · ${selectedDay} at ${selectedTime}`
                    : 'No schedule set · send manually below'}
                </p>
                <p style={{ fontSize: "13px", color: "#78716C", margin: 0 }}>
                  Suggested by Rooh · edit it or pick another
                </p>
              </div>
            </div>

            <p style={{ fontSize: "13px", color: "#78716C", margin: "0 0 8px" }}>Send to</p>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "16px" }}>
              {lovedOnes.map((p) => {
                const accepted = p.consent_status === "accepted"
                const on = accepted && selectedIds.includes(p.id)
                return (
                  <button
                    key={p.id}
                    onClick={() => togglePerson(p.id)}
                    disabled={!accepted}
                    aria-pressed={on}
                    style={{
                      padding: "6px 12px", borderRadius: "20px", fontSize: "13px",
                      border: on ? "1px solid #1C1917" : "0.5px solid #E8E0D5",
                      background: on ? "#1C1917" : "white",
                      color: on ? "#FDF8F3" : accepted ? "#78716C" : "#A8A29E",
                      cursor: accepted ? "pointer" : "not-allowed",
                    }}
                  >
                    {p.name}
                    {!accepted && (p.consent_status === "stopped" ? " · stopped" : " · waiting for YES")}
                  </button>
                )
              })}
              {lovedOnes.length > 0 && canReceive.length === 0 && (
                <p style={{ fontSize: "13px", color: "#78716C", margin: "4px 0 0", width: "100%", lineHeight: 1.5 }}>
                  You can send questions once someone replies YES. Tell them about Rooh from the People tab.
                </p>
              )}
              {lovedOnes.length === 0 && (
                <p style={{ fontSize: "13px", color: "#A8A29E", margin: 0 }}>Add someone in People first.</p>
              )}
            </div>

            {editing ? (
              <textarea
                value={promptText}
                onChange={(e) => { setPromptText(e.target.value); setCustomised(true) }}
                style={{ ...inputStyle, width: "100%", minHeight: "100px", resize: "vertical", fontFamily: "Georgia, serif", fontSize: "15px", lineHeight: 1.6, marginBottom: "16px", boxSizing: "border-box", borderLeft: "3px solid #1D9E75" }}
              />
            ) : (
              <div
                onClick={() => setEditing(true)}
                style={{ fontFamily: "Georgia, serif", fontSize: "16px", color: "#1C1917", lineHeight: 1.6, marginBottom: "16px", padding: "14px 16px", background: "#FDF8F3", borderRadius: "10px", borderLeft: "3px solid #1D9E75", cursor: "text" }}
              >
                "{promptText}"
              </div>
            )}

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                onClick={editing ? () => setEditing(false) : handleSendPrompt}
                disabled={sending || (!editing && selected.length === 0)}
                style={{ padding: "8px 18px", background: "#1C1917", color: "#FDF8F3", border: "none", borderRadius: "8px", fontSize: "13px", fontWeight: 500, cursor: sending || (!editing && selected.length === 0) ? "not-allowed" : "pointer", opacity: sending || (!editing && selected.length === 0) ? 0.6 : 1 }}
              >
                {sending ? "Sending..." : editing ? "Done editing" : selected.length > 0 ? `Send to ${selectedNames}` : "Send"}
              </button>
              {!editing && (
                <button onClick={() => setEditing(true)} style={{ padding: "8px 18px", background: "white", color: "#1C1917", border: "0.5px solid #E8E0D5", borderRadius: "8px", fontSize: "13px", cursor: "pointer" }}>
                  Edit
                </button>
              )}
              <button onClick={() => suggestFor(selectedIds)} disabled={sending} style={{ padding: "8px 18px", background: "transparent", color: "#78716C", border: "0.5px solid #E8E0D5", borderRadius: "8px", fontSize: "13px", cursor: "pointer" }}>
                Another question ↻
              </button>
            </div>
          </div>

          {sendStatus?.ok && (
            <div style={{ background: "#F0FAF6", border: "0.5px solid #9FE1CB", borderRadius: "12px", padding: "12px 16px", marginBottom: "12px" }}>
              <p style={{ fontSize: "13px", color: "#085041", margin: 0 }}>{sendStatus.text}</p>
            </div>
          )}
          {sendStatus && !sendStatus.ok && (
            <div style={{ background: "#FEF2F2", border: "0.5px solid #FECACA", borderRadius: "12px", padding: "12px 16px", marginBottom: "12px" }}>
              <p style={{ fontSize: "13px", color: "#7F1D1D", margin: 0 }}>{sendStatus.text}</p>
            </div>
          )}

          <div style={{ background: "#F0FAF6", border: "0.5px solid #9FE1CB", borderRadius: "12px", padding: "14px 16px" }}>
            <p style={{ fontSize: "13px", color: "#085041", margin: 0 }}>
              They&apos;ll get this on WhatsApp, and just need to press and hold the microphone button to reply.
            </p>
          </div>
        </div>
      )}

      {/* Schedule tab */}
      {activeTab === "schedule" && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Active schedule summary */}
          {scheduleExists && !loadingSchedule && (
            <div style={{ background: paused ? '#FFF9F4' : '#F0FAF6', border: `0.5px solid ${paused ? '#E8E0D5' : '#9FE1CB'}`, borderRadius: '12px', padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <p style={{ fontSize: '13px', fontWeight: 500, color: paused ? '#78716C' : '#085041', margin: '0 0 2px' }}>
                  {paused ? 'Schedule paused' : `Next prompt: ${nextSendDate}`}
                </p>
                <p style={{ fontSize: '12px', color: paused ? '#A8A29E' : '#1D9E75', margin: 0 }}>
                  {selectedFreq} · {selectedDay} at {selectedTime}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={handleTogglePause}
                  style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px', border: '0.5px solid #E8E0D5', background: 'white', color: '#78716C', cursor: 'pointer' }}
                >
                  {paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  onClick={handleDeleteSchedule}
                  style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px', border: '0.5px solid #FCA5A5', background: 'white', color: '#DC2626', cursor: 'pointer' }}
                >
                  Delete
                </button>
              </div>
            </div>
          )}

          {/* Schedule form */}
          <div style={{ background: "white", border: "0.5px solid #E8E0D5", borderRadius: "16px", padding: "24px" }}>
            <p style={{ fontSize: '14px', fontWeight: 500, color: '#1C1917', margin: '0 0 20px' }}>
              {scheduleExists ? 'Edit schedule' : 'Set up a schedule'}
            </p>
            <p style={{ fontSize: '13px', color: '#78716C', margin: '-12px 0 20px', lineHeight: 1.6 }}>
              Everyone who has replied YES gets their own question, written for them.
            </p>

            <div style={{ marginBottom: "20px" }}>
              <p style={{ fontSize: "13px", color: "#78716C", marginBottom: "10px" }}>Send on</p>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {DAYS.map((day) => (
                  <button
                    key={day}
                    onClick={() => setSelectedDay(day)}
                    style={{
                      padding: "6px 12px", borderRadius: "20px", fontSize: "13px",
                      border: selectedDay === day ? "1px solid #1C1917" : "0.5px solid #E8E0D5",
                      background: selectedDay === day ? "#1C1917" : "white",
                      color: selectedDay === day ? "#FDF8F3" : "#78716C",
                      cursor: "pointer",
                    }}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "20px" }}>
              <div>
                <p style={{ fontSize: "13px", color: "#78716C", marginBottom: "8px" }}>Time (their local time)</p>
                <select value={selectedTime} onChange={(e) => setSelectedTime(e.target.value)} style={inputStyle}>
                  {TIMES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <p style={{ fontSize: "13px", color: "#78716C", marginBottom: "8px" }}>Frequency</p>
                <select value={selectedFreq} onChange={(e) => setSelectedFreq(e.target.value)} style={inputStyle}>
                  {FREQUENCIES.map((f) => <option key={f}>{f}</option>)}
                </select>
              </div>
            </div>

            <div style={{ marginBottom: "24px" }}>
              <p style={{ fontSize: "13px", color: "#78716C", marginBottom: "8px" }}>Their timezone</p>
              <select value={selectedTz} onChange={(e) => setSelectedTz(e.target.value)} style={inputStyle}>
                {TIMEZONES.map((tz) => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
              </select>
            </div>

            <button
              onClick={handleSaveSchedule}
              disabled={savingSchedule}
              style={{ padding: "10px 20px", background: "#1C1917", color: "#FDF8F3", border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: 500, cursor: "pointer", opacity: savingSchedule ? 0.6 : 1 }}
            >
              {savingSchedule ? 'Saving...' : saveStatus === 'saved' ? 'Saved ✓' : scheduleExists ? 'Update schedule' : 'Save schedule'}
            </button>

            {saveStatus === 'error' && (
              <p style={{ fontSize: '13px', color: '#DC2626', margin: '10px 0 0' }}>Failed to save. Please try again.</p>
            )}
          </div>
        </div>
      )}

      {/* History tab */}
      {activeTab === "history" && (
        <div style={{ background: "white", border: "0.5px solid #E8E0D5", borderRadius: "16px", overflow: "hidden" }}>
          {historyLoading ? (
            <p style={{ padding: "24px", fontSize: "13px", color: "#A8A29E", textAlign: "center" }}>Loading...</p>
          ) : history.length === 0 ? (
            <p style={{ padding: "24px", fontSize: "13px", color: "#A8A29E", textAlign: "center" }}>No prompts sent yet.</p>
          ) : (
            history.map((item, i) => (
              <div
                key={item.id}
                style={{ display: "flex", alignItems: "flex-start", gap: "16px", padding: "14px 20px", borderBottom: i < history.length - 1 ? "0.5px solid #F5F0EA" : "none" }}
              >
                <span style={{ fontSize: "12px", color: "#A8A29E", flexShrink: 0, width: "50px", paddingTop: "2px" }}>
                  {new Date(item.sent_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </span>
                <p style={{ fontSize: "13px", color: "#57534E", flex: 1, margin: 0, lineHeight: 1.5 }}>
                  &quot;{item.prompt_text}&quot;
                  {item.parent_id && nameById[item.parent_id] && (
                    <span style={{ display: "block", fontSize: "12px", color: "#A8A29E", marginTop: "2px" }}>
                      To {nameById[item.parent_id]}
                    </span>
                  )}
                </p>
                <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "20px", flexShrink: 0, background: item.prompt_category === 'scheduled' ? '#E1F5EE' : '#F1EFE8', color: item.prompt_category === 'scheduled' ? '#085041' : '#444441' }}>
                  {item.prompt_category === 'scheduled' ? 'Scheduled' : 'Manual'}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}