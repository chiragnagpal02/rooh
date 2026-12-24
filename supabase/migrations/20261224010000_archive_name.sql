-- Optional name the owner gives their archive. Null means the default,
-- "<first name>'s archive".
alter table public.families add column if not exists archive_name text;
alter table public.families drop constraint if exists families_archive_name_length;
alter table public.families
  add constraint families_archive_name_length
  check (archive_name is null or char_length(archive_name) between 1 and 50);
