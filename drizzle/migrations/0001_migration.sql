create index content_items_week_idx on public.content_items(week_number);
create index investigations_start_week_idx on public.investigations(start_week);
create index investigations_end_week_idx on public.investigations(end_week);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Staff read profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "Users update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.handle_new_profile()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created_profile after insert on auth.users
  for each row execute function public.handle_new_profile();