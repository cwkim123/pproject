-- Table privileges for the classroom anon/publishable key (RLS still applies).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.programs to anon, authenticated;
grant select, insert, update, delete on table public.applications to anon, authenticated;
