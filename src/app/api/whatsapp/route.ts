import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { transcribeAudio } from "@/lib/whisper";
import { classifyRecording } from "@/lib/classify";
import { isValidSignature, sendWhatsAppMessage } from "@/lib/whatsapp";
import { notifyOwner, NotifiableAccount } from "@/lib/notify";
import { firstName } from "@/lib/account";
import { LovedOne } from "@/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token && token === process.env.WEBHOOK_SECRET) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (!isValidSignature(rawBody, req.headers.get("x-hub-signature-256"))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  try {
    const body = JSON.parse(rawBody);
    const message = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];

    if (!message || (message.type !== "audio" && message.type !== "text")) {
      return NextResponse.json({ status: "ignored" });
    }

    const { data } = await supabaseAdmin
      .from("parents")
      .select("*, families(*)")
      .eq("whatsapp", message.from)
      .single();

    if (!data) {
      return NextResponse.json({ status: "unknown_number" });
    }

    const lovedOne = data as LovedOne;
    const account = data.families as NotifiableAccount & { id: string };

    if (message.type === "text") {
      return NextResponse.json({
        status: await handleReply(message.text?.body ?? "", lovedOne, account),
      });
    }

    // No consent, no processing: the audio is never downloaded.
    if (lovedOne.consent_status !== "accepted") {
      if (lovedOne.consent_status === "pending") {
        await askForConsentOnce(lovedOne, account);
      }
      return NextResponse.json({ status: "no_consent" });
    }

    return NextResponse.json({
      status: await saveRecording(message.audio.id, lovedOne, account),
    });
  } catch (err) {
    console.error("Webhook error:", err);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}

async function handleReply(
  text: string,
  lovedOne: LovedOne,
  account: NotifiableAccount,
): Promise<string> {
  const reply = text.toUpperCase().replace(/[^A-Z]/g, "");
  const owner = firstName(account.adult_child_name);
  const them = firstName(lovedOne.name);

  if (reply === "YES" && lovedOne.consent_status !== "accepted") {
    await setConsent(lovedOne.id, "accepted");
    await sendWhatsAppMessage(
      lovedOne.whatsapp,
      `Thank you ${them} 🙏 You're all set. Send a voice note here whenever you like, in any language, and it will be kept safely for ${owner}. Reply STOP at any time to stop.`,
    );
    return "accepted";
  }

  if (reply === "STOP" && lovedOne.consent_status !== "stopped") {
    await setConsent(lovedOne.id, "stopped");
    await sendWhatsAppMessage(
      lovedOne.whatsapp,
      `That's done, ${them}. You won't get any more messages from Rooh, and new voice notes won't be saved. ${owner} still has what you've already shared. Reply YES if you change your mind.`,
    );
    return "stopped";
  }

  return "ignored";
}

async function setConsent(id: string, consent_status: "accepted" | "stopped") {
  const { error } = await supabaseAdmin
    .from("parents")
    .update({ consent_status, consent_at: new Date().toISOString() })
    .eq("id", id);
  // Never confirm a choice that was not saved.
  if (error) throw error;
}

async function askForConsentOnce(lovedOne: LovedOne, account: NotifiableAccount) {
  const { data: claimed } = await supabaseAdmin
    .from("parents")
    .update({ consent_reminder_sent_at: new Date().toISOString() })
    .eq("id", lovedOne.id)
    .is("consent_reminder_sent_at", null)
    .select("id");
  if (!claimed?.length) return;

  const owner = firstName(account.adult_child_name);
  await sendWhatsAppMessage(
    lovedOne.whatsapp,
    `Hi ${firstName(lovedOne.name)}, ${owner} would like to keep your stories on Rooh. Rooh saves your voice notes, writes them down using AI, and shares them with ${owner}. Reply YES if you're happy with that, or STOP if not. We haven't saved the voice note you just sent, so please send it again after replying YES.`,
  );
}

async function saveRecording(
  audioId: string,
  lovedOne: LovedOne,
  account: NotifiableAccount & { id: string },
): Promise<string> {
  const audioBuffer = await downloadMetaAudio(audioId);
  if (!audioBuffer) return "audio_download_failed";

  const filename = `${account.id}/${Date.now()}.ogg`;
  await supabaseAdmin.storage
    .from("recordings")
    .upload(filename, audioBuffer, { contentType: "audio/ogg" });

  const { data: urlData } = supabaseAdmin.storage
    .from("recordings")
    .getPublicUrl(filename);

  const { text: transcript, language } = await transcribeAudio(
    audioBuffer,
    filename,
  );

  const classification = await classifyRecording(transcript, language, {
    name: lovedOne.name,
    relationship: lovedOne.relationship,
    ownerName: account.adult_child_name,
  });

  const { error: insertError } = await supabaseAdmin.from("recordings").insert({
    family_id: account.id,
    parent_id: lovedOne.id,
    audio_url: urlData.publicUrl,
    language_detected: language,
    transcript_original: transcript,
    english_summary: classification.english_summary,
    primary_type: classification.primary_type,
    story_tags: classification.story_tags,
    legacy_tags: classification.legacy_tags,
    extracted_entities: classification.extracted_entities,
    classification_confidence: classification.confidence,
    needs_review: classification.needs_review,
  });
  if (insertError) throw insertError;

  await supabaseAdmin
    .from("parents")
    .update({ last_active: new Date().toISOString() })
    .eq("id", lovedOne.id);

  await sendWhatsAppMessage(
    lovedOne.whatsapp,
    getConfirmationMessage(
      firstName(lovedOne.name),
      firstName(account.adult_child_name),
      classification.primary_type,
    ),
  );

  if (classification.followup_prompt) {
    await sendWhatsAppMessage(lovedOne.whatsapp, classification.followup_prompt);
  }

  await notifyOwner(account, lovedOne.name);
  return "success";
}

async function downloadMetaAudio(audioId: string): Promise<Buffer | null> {
  const token = process.env.WHATSAPP_API_KEY;
  if (!token) {
    console.error("No WHATSAPP_API_KEY set");
    return null;
  }

  try {
    const metaRes = await fetch(`https://graph.facebook.com/v18.0/${audioId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const meta = await metaRes.json();

    if (!meta.url) {
      console.error("No URL in Meta response:", meta?.error?.message);
      return null;
    }

    const audioRes = await fetch(meta.url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!audioRes.ok) {
      console.error("Audio download failed:", audioRes.status, audioRes.statusText);
      return null;
    }

    return Buffer.from(await audioRes.arrayBuffer());
  } catch (err) {
    console.error("Audio download error:", err);
    return null;
  }
}

function getConfirmationMessage(them: string, owner: string, type: string): string {
  const messages: Record<string, string> = {
    story: `Thank you ${them} 🙏 Your memory has been saved safely. ${owner} will treasure this.`,
    practical: `Thank you ${them}. That important information has been saved for ${owner}.`,
    legacy: `Thank you ${them} 🙏 Your message has been saved with care, in your exact words.`,
    mixed: `Thank you ${them} 🙏 Your recording has been saved safely for ${owner}.`,
    untagged: `Thank you ${them}. Your recording has been saved.`,
  };
  return messages[type] || messages.untagged;
}
