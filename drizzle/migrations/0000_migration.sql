create type public.app_role as enum ('admin', 'editor', 'reviewer');
create type public.content_status as enum ('draft', 'in_review', 'changes_requested', 'approved', 'archived');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id) $$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.is_staff(uuid) from public, anon;
grant execute on function public.is_staff(uuid) to authenticated, service_role;

create policy "Users read own roles, admins read all" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- First account to sign up becomes the administrator; later accounts get no access until assigned.
create or replace function public.handle_first_admin()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created_first_admin after insert on auth.users
  for each row execute function public.handle_first_admin();

-- Structure
create table public.levels (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  age_range text not null,
  sort_order int not null
);
create table public.terms (
  number int primary key,
  name text not null
);
create table public.weeks (
  number int primary key,
  term_number int not null references public.terms(number)
);
create index weeks_term_idx on public.weeks(term_number);
create table public.investigations (
  number int primary key,
  title text,
  term_number int not null references public.terms(number),
  start_week int not null references public.weeks(number),
  end_week int not null references public.weeks(number),
  description text
);
create index investigations_term_idx on public.investigations(term_number);
create table public.learning_domains (
  number int primary key,
  name text,
  description text
);
create table public.integration_targets (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  website text,
  status text not null default 'not_connected',
  notes text
);

create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null references public.levels(id),
  week_number int not null references public.weeks(number),
  investigation_number int references public.investigations(number),
  domain_number int references public.learning_domains(number),
  content_type text not null default 'lesson',
  title text not null,
  summary text,
  body text,
  status content_status not null default 'draft',
  review_note text,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index content_items_level_week_idx on public.content_items(level_id, week_number);
create index content_items_inv_idx on public.content_items(investigation_number);
create index content_items_domain_idx on public.content_items(domain_number);
create index content_items_status_idx on public.content_items(status);

create table public.content_status_history (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid not null references public.content_items(id) on delete cascade,
  from_status content_status,
  to_status content_status not null,
  note text,
  changed_by uuid,
  created_at timestamptz not null default now()
);
create index content_status_history_item_idx on public.content_status_history(content_item_id, created_at desc);

grant select, insert, update, delete on public.levels, public.terms, public.weeks, public.investigations, public.learning_domains, public.integration_targets, public.content_items to authenticated;
grant select on public.content_status_history to authenticated;
grant all on public.levels, public.terms, public.weeks, public.investigations, public.learning_domains, public.integration_targets, public.content_items, public.content_status_history to service_role;

alter table public.levels enable row level security;
alter table public.terms enable row level security;
alter table public.weeks enable row level security;
alter table public.investigations enable row level security;
alter table public.learning_domains enable row level security;
alter table public.integration_targets enable row level security;
alter table public.content_items enable row level security;
alter table public.content_status_history enable row level security;

-- Staff read everything; admins manage structure.
create policy "Staff read levels" on public.levels for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Admins write levels" on public.levels for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Staff read terms" on public.terms for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Admins write terms" on public.terms for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Staff read weeks" on public.weeks for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Staff read investigations" on public.investigations for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Admins write investigations" on public.investigations for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Staff read domains" on public.learning_domains for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Admins write domains" on public.learning_domains for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Staff read integrations" on public.integration_targets for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Admins write integrations" on public.integration_targets for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Staff read content" on public.content_items for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Editors create content" on public.content_items for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')));
create policy "Staff update content" on public.content_items for update to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Admins delete content" on public.content_items for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Staff read history" on public.content_status_history for select to authenticated using ((select public.is_staff((select auth.uid()))));

-- Workflow rules enforced in the database
create or replace function public.content_items_guard()
returns trigger language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid();
declare is_admin boolean := public.has_role(uid, 'admin');
declare is_reviewer boolean := public.has_role(uid, 'reviewer');
declare is_editor boolean := public.has_role(uid, 'editor');
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(uid, new.created_by);
    new.updated_by := uid;
    if uid is not null and new.status in ('approved', 'changes_requested') and not (is_admin or is_reviewer) then
      new.status := 'draft';
    end if;
    return new;
  end if;
  new.updated_at := now();
  new.updated_by := uid;
  if uid is not null then
    if new.status is distinct from old.status
       and new.status in ('approved', 'changes_requested')
       and not (is_admin or is_reviewer) then
      raise exception 'Only reviewers or administrators can approve or request changes';
    end if;
    if not (is_admin or is_editor) and (
      new.title is distinct from old.title or new.body is distinct from old.body or new.summary is distinct from old.summary
      or new.level_id is distinct from old.level_id or new.week_number is distinct from old.week_number
      or new.investigation_number is distinct from old.investigation_number or new.domain_number is distinct from old.domain_number
      or new.content_type is distinct from old.content_type) then
      raise exception 'Only editors or administrators can edit content';
    end if;
    -- Edited approved content goes back to draft for re-approval
    if old.status = 'approved' and new.status = 'approved' and (new.title is distinct from old.title or new.body is distinct from old.body or new.summary is distinct from old.summary) then
      new.status := 'draft';
    end if;
  end if;
  return new;
end $$;
create trigger content_items_guard before insert or update on public.content_items
  for each row execute function public.content_items_guard();

create or replace function public.content_items_log()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.content_status_history (content_item_id, from_status, to_status, note, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, new.review_note, auth.uid());
  end if;
  return new;
end $$;
create trigger content_items_log after insert or update on public.content_items
  for each row execute function public.content_items_log();

-- Fixed structural seed (no curriculum content)
insert into public.levels (code, name, age_range, sort_order) values
  ('explorers', 'Little Explorers', '3–4', 1),
  ('discoverers', 'Little Discoverers', '4–5', 2),
  ('innovators', 'Little Innovators', '5–6', 3);
insert into public.terms (number, name) values (1, 'Term 1'), (2, 'Term 2'), (3, 'Term 3');
insert into public.weeks (number, term_number)
  select n, ((n - 1) / 12) + 1 from generate_series(1, 36) n;
insert into public.investigations (number, term_number, start_week, end_week)
  select n, ((n - 1) / 4) + 1, (n - 1) * 3 + 1, n * 3 from generate_series(1, 12) n;
insert into public.learning_domains (number) select n from generate_series(1, 20) n;
insert into public.integration_targets (name, website) values
  ('LearnJamaica', 'https://learnjamaica.org'),
  ('KELO Skill Racer', 'https://keloskillracer.com'),
  ('Base44', null),
  ('Emergent', null),
  ('Chalkie', null);