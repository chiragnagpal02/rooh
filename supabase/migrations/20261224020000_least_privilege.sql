-- The browser only ever reads and updates a few settings on its own account.
-- Everything else goes through the server, so take the other rights away.
revoke insert, update, delete, truncate on
  public.families, public.family_members, public.parents, public.recordings,
  public.prompt_log, public.reactions, public.seen_recordings
from anon, authenticated;

grant insert (adult_child_email, adult_child_name, adult_child_whatsapp, notify_email, notify_whatsapp)
  on public.families to authenticated;

grant update (adult_child_whatsapp, notify_email, notify_whatsapp, prompt_schedule,
  prompt_schedule_paused, checklist_dismissed, tour_completed)
  on public.families to authenticated;
