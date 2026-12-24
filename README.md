# Rooh

A private, voice-first archive of the people you love: a parent, a grandparent, a partner, a sibling, a friend. They send voice notes on WhatsApp, in their own language. Rooh transcribes and organises them, so you keep their voice, their stories and the details that matter.

## How it works

1. You add someone, and Rooh sends them a welcome message on WhatsApp.
2. They reply YES. Nothing they send is downloaded or saved before that, and STOP ends it at any time.
3. Their voice notes are transcribed, summarised and sorted into your archive.

## Stack

Next.js, Supabase, WhatsApp Cloud API, OpenAI Whisper, Claude, Resend, PostHog, Vercel.

In the database, a `families` row is an account, a `parents` row is a loved one, and `adult_child_*` is the account owner. The names predate the current product.

## Development

```bash
npm install
npm run dev
```

Database changes are in `supabase/migrations`. `/test` runs a transcript through the pipeline without WhatsApp, and is unavailable in production.

## Environment variables

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `WHATSAPP_API_KEY`, `WHATSAPP_PHONE_ID`, `WEBHOOK_SECRET`, `META_APP_SECRET`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `RESEND_AUDIENCE_ID`, `CRON_SECRET`, `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST`, `NEXT_PUBLIC_ENV`

- `META_APP_SECRET`: required. WhatsApp webhooks are rejected without it.
- `WHATSAPP_TEMPLATE_SUFFIX`: optional, for example `_v2`, to switch to newly approved message templates.
- `NEXT_PUBLIC_ROOH_WHATSAPP_NUMBER`: optional, digits with country code. Shown in the introduction people send to those they add.

People are signed out after 15 minutes without activity. The limit is in `src/lib/session.ts`, and is enforced by both `src/proxy.ts` and `src/components/idle-guard.tsx`.

Face ID and fingerprint sign-in uses Supabase passkeys. Turn them on under Authentication > Passkeys with relying party ID `rooh.family` and origin `https://rooh.family`. Changing the ID later makes every saved passkey stop working.
