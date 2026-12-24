-- "Anyone you love": relationship, per-person prompts and consent.
-- Table and column names (families, parents, ...) are kept on purpose; the
-- application code calls these rows accounts and loved ones.

alter table public.parents
  add column if not exists relationship text,
  add column if not exists consent_status text not null default 'pending',
  add column if not exists consent_at timestamptz,
  add column if not exists consent_reminder_sent_at timestamptz;

alter table public.parents drop constraint if exists parents_consent_status_check;
alter table public.parents
  add constraint parents_consent_status_check
  check (consent_status in ('pending', 'accepted', 'stopped'));

alter table public.prompt_log
  add column if not exists parent_id uuid references public.parents(id) on delete set null;

create index if not exists prompt_log_parent_id_sent_at_idx
  on public.prompt_log (parent_id, sent_at desc);

-- Voice notes were readable by anyone holding the public anon key. The app only
-- ever serves them through signed URLs created on the server, so nothing needs this.
drop policy if exists "Allow public read access to audio files c5wwbm_0" on storage.objects;
