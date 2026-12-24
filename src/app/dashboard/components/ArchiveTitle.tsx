"use client";

import { useState } from "react";

interface Props {
  /** Null until the owner picks a name of their own. */
  name: string | null;
  ownerName: string;
  onRenamed: (name: string | null) => void;
}

export default function ArchiveTitle({ name, ownerName, onRenamed }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const firstName = ownerName.trim().split(/\s+/)[0];
  const defaultName = firstName ? `${firstName}'s archive` : "Your archive";
  const title = name || defaultName;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const value = draft.trim() === defaultName ? "" : draft;
      const res = await fetch("/api/archive", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: value }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Couldn't save the name. Please try again.");
        return;
      }
      onRenamed(data.archiveName);
      setEditing(false);
    } catch {
      setError("Couldn't save the name. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <form
        onSubmit={save}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
        style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}
      >
        <input
          aria-label="Archive name"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={50}
          placeholder={defaultName}
          autoFocus
          enterKeyHint="done"
          style={{
            flex: "1 1 160px",
            minWidth: 0,
            fontFamily: "Georgia, serif",
            fontSize: "18px",
            color: "#1C1917",
            background: "white",
            border: "1px solid #D6CEC4",
            borderRadius: "10px",
            padding: "8px 12px",
          }}
        />
        <button
          type="submit"
          disabled={saving}
          style={{ height: "40px", padding: "0 16px", background: "#1C1917", color: "#FDF8F3", border: "none", borderRadius: "10px", fontSize: "14px", cursor: "pointer", opacity: saving ? 0.6 : 1 }}
        >
          {saving ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          style={{ height: "40px", padding: "0 8px", background: "none", color: "#78716C", border: "none", fontSize: "14px", cursor: "pointer" }}
        >
          Cancel
        </button>
        {error && (
          <p role="alert" style={{ width: "100%", fontSize: "13px", color: "#DC2626", margin: 0 }}>
            {error}
          </p>
        )}
      </form>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
      <h1
        style={{
          fontFamily: "Georgia, serif",
          fontSize: "20px",
          fontWeight: 400,
          color: "#1C1917",
          margin: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {title}
      </h1>
      <button
        onClick={() => {
          setDraft(title);
          setError("");
          setEditing(true);
        }}
        aria-label="Rename archive"
        title="Rename archive"
        style={{ width: "44px", height: "36px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, background: "none", border: "none", color: "#A8A29E", cursor: "pointer" }}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M11 2.5l2.5 2.5L5.5 13H3v-2.5L11 2.5z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
