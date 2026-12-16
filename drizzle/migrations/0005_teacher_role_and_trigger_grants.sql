-- 0005: view-only Teacher role + lock down trigger-only functions.
-- Teachers can read everything staff can read, but cannot write: is_staff() (used by
-- write policies) now excludes teachers, and read policies use the new can_view().

alter type public.app_role add value if not exists 'teacher';

create or replace function public.can_view(_user_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id) $$;
revoke execute on function public.can_view(uuid) from public, anon;
grant execute on function public.can_view(uuid) to authenticated, service_role;

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role::text <> 'teacher') $$;

-- Every SELECT policy that used is_staff() now uses can_view().
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname, qual from pg_policies
    where schemaname = 'public' and cmd = 'SELECT' and qual like '%is_staff%'
  loop
    execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename,
                   replace(p.qual, 'is_staff', 'can_view'));
  end loop;
end $$;

-- Trigger functions run without EXECUTE; nobody should call them through the API.
do $$
declare f text;
begin
  foreach f in array array[
    'handle_first_admin()', 'handle_new_profile()', 'content_items_guard()', 'content_items_log()',
    'competencies_guard()', 'competencies_log()', 'competency_standards_guard()', 'competency_kelo_guard()',
    'competency_week_mappings_guard()', 'competencies_primary_week_guard()'
  ] loop
    if to_regprocedure('public.' || f) is not null then
      execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    end if;
  end loop;
end $$;
