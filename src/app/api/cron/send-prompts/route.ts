import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { firstName } from '@/lib/account'
import { CLAUDE_MODEL } from '@/lib/classify'
import { pickQuestion } from '@/lib/prompts'
import { relationshipLabel } from '@/lib/relationships'
import { sendWhatsAppTemplate } from '@/lib/whatsapp'
import { LovedOne } from '@/types'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! })

const MIN_DAYS_BETWEEN: Record<string, number> = { 'Every 2 weeks': 13, 'Every month': 27 }

export async function GET(req: NextRequest) {
  // Verify this is called by Vercel cron
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const now = new Date()

  const { data: accounts, error } = await supabaseAdmin
    .from('families')
    .select('id, adult_child_name, prompt_schedule, parents(id, name, whatsapp, relationship, consent_status)')
    .not('prompt_schedule', 'is', null)
    .eq('prompt_schedule_paused', false)

  if (error || !accounts) {
    console.error('Cron fetch error:', error)
    return NextResponse.json({ error: 'Failed to fetch accounts' }, { status: 500 })
  }

  const results: { accountId: string; status: string }[] = []

  for (const account of accounts) {
    try {
      const schedule = account.prompt_schedule as {
        day: string; time: string; frequency: string; timezone: string
      }

      const today = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: schedule.timezone }).format(now)
      if (today !== schedule.day) {
        results.push({ accountId: account.id, status: 'skipped: wrong day' })
        continue
      }

      // Decided once per account, before anyone is messaged, so that sending to
      // the first person cannot block the others.
      const minDays = MIN_DAYS_BETWEEN[schedule.frequency]
      if (minDays) {
        const { data: last } = await supabaseAdmin
          .from('prompt_log')
          .select('sent_at')
          .eq('family_id', account.id)
          .eq('prompt_category', 'scheduled')
          .order('sent_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        const daysSince = last
          ? Math.floor((now.getTime() - new Date(last.sent_at).getTime()) / 86_400_000)
          : Infinity
        if (daysSince < minDays) {
          results.push({ accountId: account.id, status: `skipped: too soon (${schedule.frequency})` })
          continue
        }
      }

      const people = (account.parents as LovedOne[]).filter(p => p.consent_status === 'accepted')
      let sent = 0

      for (const person of people) {
        try {
          const question = await writeQuestion(person, account.adult_child_name)
          const ok = await sendWhatsAppTemplate(person.whatsapp, 'rooh_prompt', [firstName(person.name), question])
          if (!ok) continue

          sent++
          await supabaseAdmin.from('prompt_log').insert({
            family_id: account.id,
            parent_id: person.id,
            prompt_text: question,
            prompt_category: 'scheduled',
          })
        } catch (err) {
          // One person's failure must not stop the others.
          console.error(`Scheduled prompt failed for person ${person.id}:`, err)
        }
      }

      results.push({ accountId: account.id, status: `sent to ${sent} of ${people.length}` })
    } catch (err) {
      console.error(`Error processing account ${account.id}:`, err)
      results.push({ accountId: account.id, status: 'error' })
    }
  }

  console.log('Cron results:', results)
  return NextResponse.json({ success: true, processed: results.length, results })
}

/** Writes a question for one person, falling back to the library if Claude is unavailable. */
async function writeQuestion(person: LovedOne, ownerName: string): Promise<string> {
  const { data: recent } = await supabaseAdmin
    .from('prompt_log')
    .select('prompt_text')
    .eq('parent_id', person.id)
    .order('sent_at', { ascending: false })
    .limit(10)

  const alreadyAsked = recent?.map(p => p.prompt_text as string) ?? []
  const relationship = relationshipLabel(person.relationship)

  try {
    const response = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 200,
      messages: [{
        role: 'user',
        content: `You are writing a WhatsApp question that invites ${person.name} to record a voice memory for ${ownerName}.
${relationship ? `${person.name} is ${ownerName}'s ${relationship.toLowerCase()}.` : 'Their relationship is not known, so do not assume one.'}
Do not assume their age, gender, or any detail about their life.

Questions already sent (avoid similar topics):
${alreadyAsked.join('\n') || 'None yet'}

Write ONE warm, specific, open-ended question in English that suits this relationship and invites a personal story or memory. Keep it under 2 sentences. Never ask about health, medicines, money, insurance, or for any account or ID number. Do not include greetings or sign-offs. Reply with the question only.`,
      }],
    })
    const block = response.content[0]
    if (block?.type === 'text' && block.text.trim()) return block.text.trim()
  } catch (err) {
    console.error('Question generation failed, using the library:', err)
  }

  return pickQuestion([person.relationship], alreadyAsked)
}
