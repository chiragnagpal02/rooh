"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowser } from "@/lib/supabase";
import { LovedOne, Recording } from "@/types";
import MemoriesView from "./views/memories";
import ImportantInfoView from "./views/important-info";
import PromptsView from "./views/prompts";
import PeopleView from "./views/people";
import HealthView from "./views/health";
import SettingsView from "./views/settings";
import PasskeyOffer from "@/components/passkey-offer";
import ArchiveTitle from "./components/ArchiveTitle";
import SpotlightTour from "./components/SpotlightTour";

type View = "memories" | "info" | "prompts" | "people" | "health" | "settings";

interface Props {
  recordings: Recording[];
  lovedOnes: LovedOne[];
  userEmail: string;
  lastActive: string | null;
  loading: boolean;
  ownerName: string;
  archiveName: string | null;
  onArchiveRenamed: (name: string | null) => void;
  checklistDismissed: boolean;
  tourCompleted: boolean;
  onDismissChecklist: () => void;
  onCompleteTour: () => void;
  onMarkSeen: (id: string) => void;
  onLovedOneAdded: (lovedOne: LovedOne) => void;
}

function formatLastActive(dateStr: string | null) {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffMins < 60) return "just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return `${Math.floor(diffDays / 7)}w ago`;
}

const NAV_ITEMS: {
  key: View;
  label: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    key: "memories",
    label: "Memories",
    description:
      "Every voice note from the people you love — transcribed, summarised, and searchable.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
        <path
          d="M2 4h12M2 8h8M2 12h10"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    key: "info",
    label: "Info",
    description:
      "Key practical details extracted from recordings — insurance, bank info, property, and contacts.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
        <rect
          x="2"
          y="2"
          width="12"
          height="12"
          rx="2"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M5 8h6M5 11h4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    key: "health",
    label: "Health",
    description:
      "Doctors, medicines, symptoms, and appointments — automatically tracked from voice notes.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
        <path
          d="M8 2a4 4 0 00-4 4c0 3 4 8 4 8s4-5 4-8a4 4 0 00-4-4z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="8" cy="6" r="1.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    key: "prompts",
    label: "Prompts",
    description:
      "Send someone you love a gentle question on WhatsApp to inspire their next memory.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
        <path
          d="M2 2h12v9H9l-3 3V11H2V2z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    key: "people",
    label: "People",
    description:
      "The people whose stories you are keeping — family, friends, anyone you love.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M3 14c0-2.76 2.24-5 5-5s5 2.24 5 5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    key: "settings",
    label: "Settings",
    description:
      "Manage your notification preferences, WhatsApp number, and account details.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M8 2v1M8 13v1M2 8h1M13 8h1M3.5 3.5l.7.7M11.8 11.8l.7.7M3.5 12.5l.7-.7M11.8 4.2l.7-.7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
];

const VIEW_TITLES: Record<View, string> = {
  memories: "Memories",
  info: "Important info",
  health: "Health log",
  prompts: "Prompts",
  people: "People",
  settings: "Settings",
};

function InfoTooltip({ description }: { description: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);

  function handleMouseEnter() {
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setPos({ top: rect.top + rect.height / 2, left: rect.right + 10 });
    }
    setOpen(true);
  }

  return (
    <>
      <button
        ref={btnRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={() => setOpen(false)}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "16px",
          height: "16px",
          borderRadius: "50%",
          border: "1px solid #3C3936",
          background: "transparent",
          color: "#5F5E5A",
          fontSize: "10px",
          fontWeight: 500,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          padding: 0,
        }}
      >
        i
      </button>
      {open && (
        <div
          style={{
            position: "fixed",
            top: pos.top,
            left: pos.left,
            transform: "translateY(-50%)",
            background: "#2C2926",
            border: "0.5px solid #3C3936",
            borderRadius: "10px",
            padding: "10px 14px",
            width: "200px",
            zIndex: 9999,
            pointerEvents: "none",
          }}
        >
          <p
            style={{
              fontSize: "12px",
              color: "#E8E0D5",
              margin: 0,
              lineHeight: 1.6,
            }}
          >
            {description}
          </p>
          <div
            style={{
              position: "absolute",
              left: "-4px",
              top: "50%",
              transform: "translateY(-50%) rotate(45deg)",
              width: "8px",
              height: "8px",
              background: "#2C2926",
              borderLeft: "0.5px solid #3C3936",
              borderBottom: "0.5px solid #3C3936",
            }}
          />
        </div>
      )}
    </>
  );
}

// Settings sits in the top bar on phones, which leaves five tabs.
const MOBILE_TABS: View[] = ["memories", "prompts", "people", "health", "info"];

/** The open tab lives in the URL, so the phone's back gesture moves between tabs. */
function viewFromUrl(): View {
  if (typeof window === "undefined") return "memories";
  const tab = new URLSearchParams(window.location.search).get("tab");
  return NAV_ITEMS.find((i) => i.key === tab)?.key ?? "memories";
}

export default function LayoutShell({
  recordings,
  lovedOnes,
  userEmail,
  lastActive,
  loading,
  ownerName,
  archiveName,
  onArchiveRenamed,
  tourCompleted,
  checklistDismissed,
  onDismissChecklist,
  onCompleteTour,
  onMarkSeen,
  onLovedOneAdded,
}: Props) {
  const [view, setViewState] = useState<View>(viewFromUrl);
  const [collapsed, setCollapsed] = useState(false);
  const router = useRouter();
  const supabase = createSupabaseBrowser();
  const newCount = recordings.filter((r) => (r as any).is_new).length;

  const mostRecent = lovedOnes.reduce(
    (latest, p) => {
      if (!p.last_active) return latest;
      if (!latest?.last_active) return p;
      return p.last_active > latest.last_active ? p : latest;
    },
    null as LovedOne | null,
  );

  useEffect(() => {
    const onBack = () => {
      setViewState(viewFromUrl());
      window.scrollTo(0, 0);
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  function setView(next: View) {
    if (next !== view) {
      window.history.pushState(null, "", next === "memories" ? "/dashboard" : `?tab=${next}`);
      setViewState(next);
    }
    window.scrollTo(0, 0);
  }

  async function handleSignOut() {
    await supabase.auth.signOut({ scope: "local" });
    router.push("/login");
  }

  const sidebarWidth = collapsed ? "60px" : "200px";

  return (
    <>
      <style>{`
        .desktop-sidebar { display: flex; }
        .mobile-bottomnav, .mobile-settings { display: none; }
        @media (max-width: 768px) {
          .desktop-sidebar { display: none !important; }
          .mobile-bottomnav { display: flex; }
          .mobile-settings { display: flex; }
          .topbar { padding: calc(10px + env(safe-area-inset-top)) 16px 10px !important; }
          .main-content-pad { padding: 16px 16px calc(84px + env(safe-area-inset-bottom)) !important; }
        }
      `}</style>

      <div
        style={{ display: "flex", minHeight: "100dvh", background: "#FDF8F3" }}
      >
        {/* ── Desktop Sidebar ── */}
        <div
          className="desktop-sidebar"
          style={{
            width: sidebarWidth,
            background: "#1C1917",
            flexDirection: "column",
            flexShrink: 0,
            position: "sticky",
            top: 0,
            height: "100vh",
            transition: "width 0.2s ease",
            overflow: "hidden",
            zIndex: 30,
          }}
        >
          <div
            style={{
              padding: collapsed ? "20px 0" : "20px 16px",
              borderBottom: "0.5px solid #2C2926",
              display: "flex",
              alignItems: "center",
              justifyContent: collapsed ? "center" : "space-between",
            }}
          >
            {!collapsed && (
              <div
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <span style={{ color: "#1D9E75", fontSize: "18px" }}>∿</span>
                <span
                  style={{
                    fontSize: "22px",
                    color: "#FDF8F3",
                    fontFamily: "Georgia, serif",
                  }}
                >
                  Rooh
                </span>
              </div>
            )}
            <button
              onClick={() => setCollapsed(!collapsed)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "#5F5E5A",
                padding: "4px",
                display: "flex",
                alignItems: "center",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                {collapsed ? (
                  <path
                    d="M6 4l4 4-4 4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : (
                  <path
                    d="M10 4l-4 4 4 4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </svg>
            </button>
          </div>

          <div
            style={{
              flex: 1,
              padding: "12px 8px",
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            {NAV_ITEMS.map((item) => (
              <div
                key={item.key}
                style={{ display: "flex", alignItems: "center", gap: "4px" }}
              >
                <button
                  onClick={() => setView(item.key)}
                  title={collapsed ? item.label : undefined}
                  style={{
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: collapsed ? "9px 0" : "9px 10px",
                    justifyContent: collapsed ? "center" : "flex-start",
                    borderRadius: "8px",
                    cursor: "pointer",
                    background: view === item.key ? "#1D9E75" : "none",
                    border: "none",
                    color: view === item.key ? "#FDF8F3" : "#78716C",
                    fontSize: "13px",
                    transition: "all 0.15s",
                    position: "relative",
                  }}
                >
                  {item.icon}
                  {!collapsed && (
                    <span style={{ flex: 1, textAlign: "left" }}>
                      {item.label}
                    </span>
                  )}
                  {item.key === "memories" && newCount > 0 && (
                    <span
                      style={{
                        background:
                          view === item.key
                            ? "rgba(255,255,255,0.25)"
                            : "#1D9E75",
                        color: "white",
                        fontSize: "10px",
                        padding: "1px 6px",
                        borderRadius: "20px",
                        minWidth: "18px",
                        textAlign: "center",
                      }}
                    >
                      {newCount}
                    </span>
                  )}
                </button>
                {!collapsed && <InfoTooltip description={item.description} />}
              </div>
            ))}
          </div>

          <div
            style={{ padding: "12px 8px", borderTop: "0.5px solid #2C2926" }}
          >
            <button
              onClick={handleSignOut}
              title={collapsed ? "Sign out" : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: collapsed ? "9px 0" : "9px 10px",
                justifyContent: collapsed ? "center" : "flex-start",
                borderRadius: "8px",
                cursor: "pointer",
                background: "none",
                border: "none",
                color: "#5F5E5A",
                fontSize: "13px",
                width: "100%",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M6 2H3a1 1 0 00-1 1v10a1 1 0 001 1h3M10 11l3-3-3-3M13 8H6"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {!collapsed && <span>Sign out</span>}
            </button>
          </div>
        </div>

        {/* ── Main content ── */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
          }}
        >
          {/* Topbar */}
          <div
            className="topbar"
            style={{
              background: "#FDF8F3",
              borderBottom: "0.5px solid #E8E0D5",
              padding: "14px 24px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              position: "sticky",
              top: 0,
              zIndex: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p
                style={{
                  fontSize: "11px",
                  fontWeight: 500,
                  color: "#1D9E75",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  margin: "0 0 4px",
                }}
              >
                {VIEW_TITLES[view]}
              </p>
              <ArchiveTitle
                name={archiveName}
                ownerName={ownerName}
                onRenamed={onArchiveRenamed}
              />
            </div>
            <button
              className="mobile-settings"
              onClick={() => setView("settings")}
              aria-label="Settings"
              aria-current={view === "settings" ? "page" : undefined}
              style={{
                width: "44px",
                height: "44px",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                background: "none",
                border: "none",
                color: view === "settings" ? "#1D9E75" : "#78716C",
                cursor: "pointer",
              }}
            >
              {NAV_ITEMS.find((i) => i.key === "settings")!.icon}
            </button>
            </div>

            {mostRecent && lastActive && (
              <div
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <div
                  style={{
                    width: "7px",
                    height: "7px",
                    borderRadius: "50%",
                    background: "#1D9E75",
                  }}
                />
                <span style={{ fontSize: "12px", color: "#A8A29E" }}>
                  {mostRecent.name.split(" ")[0]} last recorded{" "}
                  {formatLastActive(lastActive)}
                </span>
              </div>
            )}
          </div>

          {/* Page content */}
          <div
            className="main-content-pad app-content"
            style={{
              flex: 1,
              padding: "32px 24px",
              maxWidth: "720px",
              width: "100%",
              margin: "0 auto",
              boxSizing: "border-box",
            }}
          >
            {view === "memories" && (
              <MemoriesView
                recordings={recordings}
                lovedOnes={lovedOnes}
                loading={loading}
                onMarkSeen={onMarkSeen}
                checklistDismissed={checklistDismissed}
                onDismissChecklist={onDismissChecklist}
                onGoToPrompts={() => setView("prompts")}
              />
            )}
            {view === "info" && (
              <ImportantInfoView recordings={recordings} lovedOnes={lovedOnes} />
            )}
            {view === "health" && (
              <HealthView recordings={recordings} lovedOnes={lovedOnes} />
            )}
            {view === "prompts" && (
              <PromptsView userEmail={userEmail} lovedOnes={lovedOnes} />
            )}
            {view === "people" && (
              <PeopleView
                lovedOnes={lovedOnes}
                ownerName={ownerName}
                onLovedOneAdded={onLovedOneAdded}
              />
            )}
            {view === "settings" && <SettingsView userEmail={userEmail} />}
          </div>
        </div>

        {/* ── Mobile Bottom Nav ── */}
        <nav
          className="mobile-bottomnav"
          aria-label="Main"
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 40,
            background: "#FFFDFB",
            borderTop: "0.5px solid #E8E0D5",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
        >
          {MOBILE_TABS.map((key) => {
            const item = NAV_ITEMS.find((i) => i.key === key)!;
            const active = view === key;
            return (
              <button
                key={key}
                onClick={() => setView(key)}
                aria-current={active ? "page" : undefined}
                style={{
                  flex: 1,
                  height: "60px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "4px",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: active ? "#14805D" : "#78716C",
                  position: "relative",
                }}
              >
                {item.icon}
                <span style={{ fontSize: "11px", fontWeight: active ? 600 : 400 }}>
                  {item.label}
                </span>
                {key === "memories" && newCount > 0 && (
                  <span
                    aria-label={`${newCount} new`}
                    style={{
                      position: "absolute",
                      top: "8px",
                      left: "calc(50% + 8px)",
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      background: "#1D9E75",
                    }}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
      {tourCompleted && <PasskeyOffer />}
      {!tourCompleted && (
        <SpotlightTour
          onComplete={onCompleteTour}
        />
      )}
    </>
  );
}
