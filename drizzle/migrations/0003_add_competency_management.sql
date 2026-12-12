create type public.competency_status as enum ('draft', 'in_review', 'changes_requested', 'approved', 'published');
create type public.verification_status as enum ('unverified', 'verified');

alter table public.levels add column expected_competency_count integer;
update public.levels set expected_competency_count = case code
  when 'explorers' then 173
  when 'discoverers' then 182
  when 'innovators' then 195
  else expected_competency_count
end;
alter table public.levels alter column expected_competency_count set not null;
alter table public.levels add constraint levels_expected_competency_count_positive check (expected_competency_count > 0);

create table public.competencies (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  level_id uuid not null references public.levels(id),
  domain_number integer not null references public.learning_domains(number),
  investigation_number integer not null references public.investigations(number),
  week_number integer not null references public.weeks(number),
  observable_objective text not null,
  vocabulary_primary_label text not null,
  vocabulary_primary text not null,
  vocabulary_secondary_label text not null,
  vocabulary_secondary text not null,
  suggested_activities text not null,
  differentiation text not null,
  brightstep_1 text not null,
  brightstep_2 text not null,
  brightstep_3 text not null,
  brightstep_4 text not null,
  brightstep_5 text not null,
  status public.competency_status not null default 'draft',
  review_note text,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index competencies_identifier_unique on public.competencies(lower(identifier));
create index competencies_level_status_idx on public.competencies(level_id, status);
create index competencies_domain_idx on public.competencies(domain_number);
create index competencies_investigation_idx on public.competencies(investigation_number);
create index competencies_week_idx on public.competencies(week_number);
create index competencies_created_by_idx on public.competencies(created_by);
create index competencies_updated_by_idx on public.competencies(updated_by);
grant select, insert, update, delete on public.competencies to authenticated;
grant all on public.competencies to service_role;
alter table public.competencies enable row level security;
create policy "Staff read competencies" on public.competencies for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Editors create competencies" on public.competencies for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')));
create policy "Staff update competencies" on public.competencies for update to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Admins delete competencies" on public.competencies for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create table public.competency_standards (
  id uuid primary key default gen_random_uuid(),
  competency_id uuid not null references public.competencies(id) on delete cascade,
  framework text not null,
  reference_code text not null,
  description text,
  source_url text,
  verification_status public.verification_status not null default 'unverified',
  verification_note text,
  verified_by uuid,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index competency_standards_reference_unique on public.competency_standards(competency_id, lower(framework), lower(reference_code));
create index competency_standards_competency_idx on public.competency_standards(competency_id);
create index competency_standards_verified_by_idx on public.competency_standards(verified_by);
grant select, insert, update, delete on public.competency_standards to authenticated;
grant all on public.competency_standards to service_role;
alter table public.competency_standards enable row level security;
create policy "Staff read competency standards" on public.competency_standards for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Editors create competency standards" on public.competency_standards for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')));
create policy "Staff update competency standards" on public.competency_standards for update to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Editors delete competency standards" on public.competency_standards for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')));

create table public.competency_kelo_mappings (
  id uuid primary key default gen_random_uuid(),
  competency_id uuid not null references public.competencies(id) on delete cascade,
  activity_reference text not null,
  activity_title text,
  activity_url text,
  verification_status public.verification_status not null default 'unverified',
  notes text,
  verified_by uuid,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index competency_kelo_activity_unique on public.competency_kelo_mappings(competency_id, lower(activity_reference));
create index competency_kelo_competency_idx on public.competency_kelo_mappings(competency_id);
create index competency_kelo_verified_by_idx on public.competency_kelo_mappings(verified_by);
grant select, insert, update, delete on public.competency_kelo_mappings to authenticated;
grant all on public.competency_kelo_mappings to service_role;
alter table public.competency_kelo_mappings enable row level security;
create policy "Staff read KELO mappings" on public.competency_kelo_mappings for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Editors create KELO mappings" on public.competency_kelo_mappings for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')));
create policy "Staff update KELO mappings" on public.competency_kelo_mappings for update to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Editors delete KELO mappings" on public.competency_kelo_mappings for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')));

create table public.competency_status_history (
  id uuid primary key default gen_random_uuid(),
  competency_id uuid not null references public.competencies(id) on delete cascade,
  from_status public.competency_status,
  to_status public.competency_status not null,
  note text,
  changed_by uuid,
  created_at timestamptz not null default now()
);
create index competency_status_history_item_idx on public.competency_status_history(competency_id, created_at desc);
create index competency_status_history_changed_by_idx on public.competency_status_history(changed_by);
grant select on public.competency_status_history to authenticated;
grant all on public.competency_status_history to service_role;
alter table public.competency_status_history enable row level security;
create policy "Staff read competency history" on public.competency_status_history for select to authenticated using ((select public.is_staff((select auth.uid()))));

create or replace function public.competencies_guard()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  is_admin boolean := public.has_role(uid, 'admin');
  is_reviewer boolean := public.has_role(uid, 'reviewer');
  is_editor boolean := public.has_role(uid, 'editor');
  content_changed boolean;
begin
  if tg_op = 'INSERT' then
    new.identifier := trim(new.identifier);
    new.created_by := coalesce(uid, new.created_by);
    new.updated_by := uid;
    new.status := 'draft';
    if not exists (select 1 from public.investigations i where i.number = new.investigation_number and new.week_number between i.start_week and i.end_week) then
      raise exception 'The selected week is outside the selected investigation';
    end if;
    return new;
  end if;
  new.identifier := trim(new.identifier);
  new.updated_at := now();
  new.updated_by := uid;
  content_changed := new.identifier is distinct from old.identifier
    or new.level_id is distinct from old.level_id or new.domain_number is distinct from old.domain_number
    or new.investigation_number is distinct from old.investigation_number or new.week_number is distinct from old.week_number
    or new.observable_objective is distinct from old.observable_objective
    or new.vocabulary_primary_label is distinct from old.vocabulary_primary_label or new.vocabulary_primary is distinct from old.vocabulary_primary
    or new.vocabulary_secondary_label is distinct from old.vocabulary_secondary_label or new.vocabulary_secondary is distinct from old.vocabulary_secondary
    or new.suggested_activities is distinct from old.suggested_activities or new.differentiation is distinct from old.differentiation
    or new.brightstep_1 is distinct from old.brightstep_1 or new.brightstep_2 is distinct from old.brightstep_2
    or new.brightstep_3 is distinct from old.brightstep_3 or new.brightstep_4 is distinct from old.brightstep_4
    or new.brightstep_5 is distinct from old.brightstep_5;
  if content_changed and not (is_admin or is_editor) then
    raise exception 'Only editors or administrators can edit competency content';
  end if;
  if not exists (select 1 from public.investigations i where i.number = new.investigation_number and new.week_number between i.start_week and i.end_week) then
    raise exception 'The selected week is outside the selected investigation';
  end if;
  if new.status is distinct from old.status then
    if new.status = 'published' and old.status <> 'approved' then
      raise exception 'Only approved competencies can be published';
    end if;
    if is_admin then
      null;
    elsif is_editor and old.status in ('draft', 'changes_requested') and new.status = 'in_review' then
      null;
    elsif is_reviewer and old.status = 'in_review' and new.status in ('approved', 'changes_requested') then
      null;
    else
      raise exception 'This role cannot make that workflow transition';
    end if;
  end if;
  if content_changed and old.status in ('approved', 'published') and new.status in ('approved', 'published') then
    new.status := 'draft';
  end if;
  return new;
end $$;
create trigger competencies_guard before insert or update on public.competencies for each row execute function public.competencies_guard();

create or replace function public.competencies_log()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.competency_status_history (competency_id, from_status, to_status, note, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, new.review_note, auth.uid());
  end if;
  return new;
end $$;
create trigger competencies_log after insert or update on public.competencies for each row execute function public.competencies_log();

create or replace function public.competency_standards_guard()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  is_admin boolean := public.has_role(uid, 'admin');
  is_reviewer boolean := public.has_role(uid, 'reviewer');
  is_editor boolean := public.has_role(uid, 'editor');
begin
  if tg_op = 'UPDATE' and not (is_admin or is_editor) and is_reviewer and (
    new.framework is distinct from old.framework or new.reference_code is distinct from old.reference_code
    or new.description is distinct from old.description or new.source_url is distinct from old.source_url) then
    raise exception 'Reviewers can only change standards verification';
  end if;
  if new.verification_status = 'verified' then
    if nullif(trim(coalesce(new.source_url, '')), '') is null then
      raise exception 'A source URL is required before verification';
    end if;
    if uid is not null and not (is_admin or is_reviewer) then
      raise exception 'Only reviewers or administrators can verify standards references';
    end if;
    new.verified_by := uid;
    new.verified_at := now();
  else
    new.verified_by := null;
    new.verified_at := null;
  end if;
  return new;
end $$;
create trigger competency_standards_guard before insert or update on public.competency_standards for each row execute function public.competency_standards_guard();

create or replace function public.competency_kelo_guard()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  is_admin boolean := public.has_role(uid, 'admin');
  is_reviewer boolean := public.has_role(uid, 'reviewer');
  is_editor boolean := public.has_role(uid, 'editor');
begin
  if tg_op = 'UPDATE' and not (is_admin or is_editor) and is_reviewer and (
    new.activity_reference is distinct from old.activity_reference or new.activity_title is distinct from old.activity_title
    or new.activity_url is distinct from old.activity_url) then
    raise exception 'Reviewers can only change activity mapping verification';
  end if;
  if new.verification_status = 'verified' then
    if nullif(trim(coalesce(new.activity_url, '')), '') is null then
      raise exception 'An activity URL is required before verification';
    end if;
    if uid is not null and not (is_admin or is_reviewer) then
      raise exception 'Only reviewers or administrators can verify activity mappings';
    end if;
    new.verified_by := uid;
    new.verified_at := now();
  else
    new.verified_by := null;
    new.verified_at := null;
  end if;
  return new;
end $$;
create trigger competency_kelo_guard before insert or update on public.competency_kelo_mappings for each row execute function public.competency_kelo_guard();

create or replace function public.import_competencies(payload jsonb)
returns integer language plpgsql security definer set search_path = public
as $$
declare
  imported_count integer;
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'editor')) then
    raise exception 'Only editors or administrators can import competencies';
  end if;
  if jsonb_typeof(payload) <> 'array' or jsonb_array_length(payload) = 0 or jsonb_array_length(payload) > 550 then
    raise exception 'Import must contain between 1 and 550 competencies';
  end if;
  with source as (
    select * from jsonb_to_recordset(payload) as x(identifier text)
  ), duplicates as (
    select c.identifier from public.competencies c join source s on lower(c.identifier) = lower(trim(s.identifier))
  )
  select string_agg(identifier, ', ') into strict imported_count from duplicates;
exception
  when no_data_found then null;
  when too_many_rows then
    raise exception 'The import contains identifiers that already exist';
end $$;

-- The import implementation is completed separately below to keep duplicate errors explicit.
create or replace function public.import_competencies(payload jsonb)
returns integer language plpgsql security definer set search_path = public
as $$
declare
  imported_count integer;
  duplicate_ids text;
  capacity_problem text;
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'editor')) then
    raise exception 'Only editors or administrators can import competencies';
  end if;
  if jsonb_typeof(payload) <> 'array' or jsonb_array_length(payload) = 0 or jsonb_array_length(payload) > 550 then
    raise exception 'Import must contain between 1 and 550 competencies';
  end if;
  with source as (select trim(x.identifier) as identifier from jsonb_to_recordset(payload) as x(identifier text))
  select string_agg(c.identifier, ', ' order by c.identifier) into duplicate_ids
  from public.competencies c join source s on lower(c.identifier) = lower(s.identifier);
  if duplicate_ids is not null then
    raise exception 'Identifiers already exist: %', duplicate_ids;
  end if;
  with incoming as (
    select x.level_id, count(*) as amount from jsonb_to_recordset(payload) as x(level_id uuid) group by x.level_id
  )
  select l.name || ' would exceed its capacity of ' || l.expected_competency_count into capacity_problem
  from incoming i join public.levels l on l.id = i.level_id
  where (select count(*) from public.competencies c where c.level_id = l.id) + i.amount > l.expected_competency_count
  limit 1;
  if capacity_problem is not null then
    raise exception '%', capacity_problem;
  end if;
  with inserted as (
    insert into public.competencies (
      identifier, level_id, domain_number, investigation_number, week_number, observable_objective,
      vocabulary_primary_label, vocabulary_primary, vocabulary_secondary_label, vocabulary_secondary,
      suggested_activities, differentiation, brightstep_1, brightstep_2, brightstep_3, brightstep_4, brightstep_5
    )
    select trim(x.identifier), x.level_id, x.domain_number, x.investigation_number, x.week_number, x.observable_objective,
      x.vocabulary_primary_label, x.vocabulary_primary, x.vocabulary_secondary_label, x.vocabulary_secondary,
      x.suggested_activities, x.differentiation, x.brightstep_1, x.brightstep_2, x.brightstep_3, x.brightstep_4, x.brightstep_5
    from jsonb_to_recordset(payload) as x(
      identifier text, level_id uuid, domain_number integer, investigation_number integer, week_number integer,
      observable_objective text, vocabulary_primary_label text, vocabulary_primary text,
      vocabulary_secondary_label text, vocabulary_secondary text, suggested_activities text, differentiation text,
      brightstep_1 text, brightstep_2 text, brightstep_3 text, brightstep_4 text, brightstep_5 text
    )
    returning id, identifier
  )
  select count(*) into imported_count from inserted;
  insert into public.competency_standards (competency_id, framework, reference_code, description, source_url, verification_status, verification_note)
  select c.id, s.framework, s.reference_code, s.description, s.source_url, coalesce(s.verification_status, 'unverified'), s.verification_note
  from jsonb_array_elements(payload) item
  join public.competencies c on lower(c.identifier) = lower(trim(item->>'identifier'))
  cross join lateral jsonb_to_recordset(coalesce(item->'standards', '[]'::jsonb)) as s(
    framework text, reference_code text, description text, source_url text,
    verification_status public.verification_status, verification_note text
  );
  insert into public.competency_kelo_mappings (competency_id, activity_reference, activity_title, activity_url, verification_status, notes)
  select c.id, k.activity_reference, k.activity_title, k.activity_url, coalesce(k.verification_status, 'unverified'), k.notes
  from jsonb_array_elements(payload) item
  join public.competencies c on lower(c.identifier) = lower(trim(item->>'identifier'))
  cross join lateral jsonb_to_recordset(coalesce(item->'kelo_mappings', '[]'::jsonb)) as k(
    activity_reference text, activity_title text, activity_url text,
    verification_status public.verification_status, notes text
  );
  return imported_count;
end $$;
revoke execute on function public.import_competencies(jsonb) from public, anon;
grant execute on function public.import_competencies(jsonb) to authenticated, service_role;