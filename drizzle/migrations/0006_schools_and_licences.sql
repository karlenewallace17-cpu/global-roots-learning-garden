-- 0006: School accounts, licences and invite codes.
-- A school has a seat limit and an end date. Teachers join with the school's invite code and get
-- the view-only Teacher role automatically. A school admin (e.g. the principal) can see and remove
-- their own teachers. When a licence ends (or is switched off), teachers who belong only to
-- ended schools lose read access. Teachers added by hand with no school are unaffected.

create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9-]{4,40}$'),
  seat_limit integer not null default 10 check (seat_limit between 1 and 1000),
  expires_on date not null,
  active boolean not null default true,
  contact_email text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.school_members (
  user_id uuid not null references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  is_school_admin boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (user_id, school_id)
);
create index if not exists school_members_school_idx on public.school_members (school_id);

alter table public.schools enable row level security;
alter table public.school_members enable row level security;
grant select, insert, update, delete on public.schools, public.school_members to authenticated;
grant all on public.schools, public.school_members to service_role;

-- Administrators manage everything; members can read their own membership and their own school.
create policy "Admins manage schools" on public.schools for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Members read own school" on public.schools for select to authenticated
  using (exists (select 1 from public.school_members m where m.school_id = schools.id and m.user_id = (select auth.uid())));
create policy "Admins manage school members" on public.school_members for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Members read own membership" on public.school_members for select to authenticated
  using (user_id = (select auth.uid()));

-- A licence is current when the school is switched on and its end date has not passed.
create or replace function public.school_is_current(_school_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.schools where id = _school_id and active and expires_on >= current_date) $$;
revoke execute on function public.school_is_current(uuid) from public, anon;
grant execute on function public.school_is_current(uuid) to authenticated, service_role;

-- Read access: any staff role, or a Teacher who has no school (added by hand) or at least one current school.
create or replace function public.can_view(_user_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role::text <> 'teacher')
      or (exists (select 1 from public.user_roles where user_id = _user_id and role::text = 'teacher')
          and (not exists (select 1 from public.school_members where user_id = _user_id)
               or exists (select 1 from public.school_members m where m.user_id = _user_id and public.school_is_current(m.school_id))))
$$;

-- Join a school with its invite code. Returns the school's name.
create or replace function public.redeem_school_code(_code text)
returns text language plpgsql security definer set search_path = public
as $$
declare
  s public.schools;
  used integer;
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  select * into s from public.schools where invite_code = upper(trim(_code));
  if not found then raise exception 'That school code was not found. Check it and try again.'; end if;
  if not s.active or s.expires_on < current_date then raise exception 'This school''s licence has ended. Ask your school to renew it.'; end if;
  if exists (select 1 from public.school_members where user_id = me and school_id = s.id) then
    insert into public.user_roles (user_id, role) values (me, 'teacher') on conflict do nothing;
    return s.name;
  end if;
  perform 1 from public.schools where id = s.id for update; -- serialise seat counting
  select count(*) into used from public.school_members where school_id = s.id;
  if used >= s.seat_limit then raise exception 'All % seats for % are in use. Ask your school to add seats.', s.seat_limit, s.name; end if;
  insert into public.school_members (user_id, school_id) values (me, s.id);
  insert into public.user_roles (user_id, role) values (me, 'teacher') on conflict do nothing;
  return s.name;
end $$;
revoke execute on function public.redeem_school_code(text) from public, anon;
grant execute on function public.redeem_school_code(text) to authenticated;

-- Roster for a school: its school admins and the studio administrators can read it.
create or replace function public.school_roster(_school_id uuid)
returns table (user_id uuid, email text, display_name text, is_school_admin boolean, joined_at timestamptz)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not (public.has_role(auth.uid(), 'admin')
          or exists (select 1 from public.school_members where school_id = _school_id and user_id = auth.uid() and is_school_admin)) then
    raise exception 'Only this school''s admin can see its teachers.';
  end if;
  return query
    select m.user_id, p.email, p.display_name, m.is_school_admin, m.joined_at
    from public.school_members m left join public.profiles p on p.id = m.user_id
    where m.school_id = _school_id order by m.joined_at;
end $$;
revoke execute on function public.school_roster(uuid) from public, anon;
grant execute on function public.school_roster(uuid) to authenticated;

-- Remove a teacher from a school (school admin or studio administrator). Frees the seat.
-- Their Teacher role is removed too if they belong to no other school.
create or replace function public.remove_school_member(_school_id uuid, _user_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not (public.has_role(auth.uid(), 'admin')
          or exists (select 1 from public.school_members where school_id = _school_id and user_id = auth.uid() and is_school_admin)) then
    raise exception 'Only this school''s admin can remove its teachers.';
  end if;
  if _user_id = auth.uid() then raise exception 'You can''t remove yourself.'; end if;
  delete from public.school_members where school_id = _school_id and user_id = _user_id;
  if not exists (select 1 from public.school_members where user_id = _user_id) then
    delete from public.user_roles where user_id = _user_id and role = 'teacher';
  end if;
end $$;
revoke execute on function public.remove_school_member(uuid, uuid) from public, anon;
grant execute on function public.remove_school_member(uuid, uuid) to authenticated;
