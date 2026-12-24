import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { classifyRecording } from '@/lib/classify'
import { getPostHogClient } from '@/lib/posthog-server'
import { getSessionAccount, isProduction } from '@/lib/account'
import { notifyOwner, NotifiableAccount } from '@/lib/notify'

/** Runs a pasted transcript through the pipeline. Not available in production. */
export async function POST(req: NextRequest) {
  if (isProduction) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  try {
    const { account, error: authError, status } = await getSessionAccount()
    if (!account) return NextResponse.json({ error: authError }, { status })

    const { transcript, language, loved_one_id } = await req.json()
    if (!transcript || !loved_one_id) {
      return NextResponse.json({ error: 'transcript and loved_one_id are required' }, { status: 400 })
    }

    const { data: lovedOne } = await supabaseAdmin
      .from('parents')
      .select('id, name, relationship')
      .eq('id', loved_one_id)
      .eq('family_id', account.id)
      .single()

    if (!lovedOne) return NextResponse.json({ error: 'Person not found' }, { status: 404 })

    const classification = await classifyRecording(transcript, language || 'english', {
      name: lovedOne.name,
      relationship: lovedOne.relationship,
      ownerName: account.adult_child_name,
    })

    const { data: recording, error } = await supabaseAdmin
      .from('recordings')
      .insert({
        family_id: account.id,
        parent_id: lovedOne.id,
        audio_url: null,
        language_detected: language || 'english',
        transcript_original: transcript,
        english_summary: classification.english_summary,
        primary_type: classification.primary_type,
        story_tags: classification.story_tags,
        legacy_tags: classification.legacy_tags,
        extracted_entities: classification.extracted_entities,
        classification_confidence: classification.confidence,
        needs_review: classification.needs_review,
      })
      .select()
      .single()

    if (error) {
      console.error('DB error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    getPostHogClient().capture({
      distinctId: account.id,
      event: 'test_recording_submitted',
      properties: {
        recording_id: recording.id,
        family_id: account.id,
        primary_type: classification.primary_type,
        language: language || 'english',
        classification_confidence: classification.confidence,
      },
    })

    const notifications = await notifyOwner(account as unknown as NotifiableAccount, lovedOne.name)
    return NextResponse.json({ success: true, recording, classification, notifications })
  } catch (err) {
    console.error('Test recording error:', err)
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 })
  }
}
