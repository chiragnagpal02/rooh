"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase";
import { LovedOne, Recording } from "@/types";
import { useRouter } from "next/navigation";
import LayoutShell from "./layout-shell";

export default function Dashboard() {
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [lovedOnes, setLovedOnes] = useState<LovedOne[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(true);
  const [userEmail, setUserEmail] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [archiveName, setArchiveName] = useState<string | null>(null);
  const [lastActive, setLastActive] = useState<string | null>(null);
  const [checklistDismissed, setChecklistDismissed] = useState(false);
  const [tourCompleted, setTourCompleted] = useState(false);
  const router = useRouter();
  const supabase = createSupabaseBrowser();

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }
    setUserEmail(user.email || "");

    // A `families` row is the account; `adult_child_*` is its owner.
    const { data: family } = await supabase
      .from("families")
      .select(
        "id, adult_child_name, archive_name, checklist_dismissed, tour_completed",
      )
      .eq("adult_child_email", user.email)
      .single();

    if (!family) {
      router.push("/onboarding");
      return;
    }

    setOwnerName(family.adult_child_name);
    setArchiveName(family.archive_name);
    setChecking(false);
    setChecklistDismissed(family.checklist_dismissed ?? false);
    setTourCompleted(family.tour_completed ?? false);

    const res = await fetch("/api/recordings");
    const data = await res.json();
    if (data.recordings) setRecordings(data.recordings);
    if (data.lovedOnes) setLovedOnes(data.lovedOnes);
    if (data.lastActive) setLastActive(data.lastActive);
    setLoading(false);
  }

async function handleDismissChecklist() {
  setChecklistDismissed(true)
  await supabase.from('families').update({ checklist_dismissed: true }).eq('adult_child_email', userEmail)
}

async function handleCompleteTour() {
  setTourCompleted(true)
  await supabase.from('families').update({ tour_completed: true }).eq('adult_child_email', userEmail)
}

  async function handleMarkSeen(recordingId: string) {
    await fetch("/api/seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recording_id: recordingId }),
    });
    setRecordings((prev) =>
      prev.map((r) => (r.id === recordingId ? { ...r, is_new: false } : r)),
    );
  }

  function handleLovedOneAdded(added: LovedOne) {
    setLovedOnes((prev) => [...prev, added]);
  }

  if (checking) {
    return (
      <main
        style={{
          background: "#FDF8F3",
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <p style={{ fontFamily: "Georgia, serif", fontSize: "26px", color: "#1C1917" }}>Rooh</p>
      </main>
    );
  }

return (
  <LayoutShell
    recordings={recordings}
    lovedOnes={lovedOnes}
    userEmail={userEmail}
    ownerName={ownerName}
    archiveName={archiveName}
    onArchiveRenamed={setArchiveName}
    lastActive={lastActive}
    loading={loading}
    checklistDismissed={checklistDismissed}
    tourCompleted={tourCompleted}
    onMarkSeen={handleMarkSeen}
    onLovedOneAdded={handleLovedOneAdded}
    onDismissChecklist={handleDismissChecklist}
    onCompleteTour={handleCompleteTour}
  />
 )
};
