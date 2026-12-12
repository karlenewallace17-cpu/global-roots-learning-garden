-- Revisit weeks: one competency can be revisited, reinforced or assessed in extra weeks
-- without duplicating the competency. Adapted from the "global-roots-import" package.
-- The competency's own week stays its primary week.

create table public.competency_week_mappings (
  id uuid primary key default gen_random_uuid(),
  competency_id uuid not null references public.competencies(id) on delete cascade,
  investigation_number integer not null references public.investigations(number),
  week_number integer not null references public.weeks(number),
  mapping_type text not null default 'revisit' check (mapping_type in ('revisit', 'reinforce', 'assess')),
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index competency_week_mappings_unique on public.competency_week_mappings (competency_id, week_number);
create index competency_week_mappings_week_idx on public.competency_week_mappings (week_number);
create index competency_week_mappings_created_by_idx on public.competency_week_mappings (created_by);

create or replace function public.competency_week_mappings_guard()
returns trigger language plpgsql set search_path = public
as $$
begin
  if not exists (
    select 1 from public.investigations i
    where i.number = new.investigation_number and new.week_number between i.start_week and i.end_week
  ) then
    raise exception 'Week % is not part of investigation %', new.week_number, new.investigation_number;
  end if;
  if exists (select 1 from public.competencies c where c.id = new.competency_id and c.week_number = new.week_number) then
    raise exception 'Week % is already this competency''s main week', new.week_number;
  end if;
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
  elsif new.competency_id is distinct from old.competency_id then
    raise exception 'A revisit week cannot be moved to another competency';
  end if;
  return new;
end $$;
create trigger competency_week_mappings_guard before insert or update on public.competency_week_mappings
  for each row execute function public.competency_week_mappings_guard();

-- A competency's main week can't be moved onto one of its own revisit weeks.
create or replace function public.competencies_primary_week_guard()
returns trigger language plpgsql set search_path = public
as $$
begin
  if new.week_number is distinct from old.week_number and exists (
    select 1 from public.competency_week_mappings m where m.competency_id = new.id and m.week_number = new.week_number
  ) then
    raise exception 'Week % is already a revisit week of this competency; remove that revisit first', new.week_number;
  end if;
  return new;
end $$;
create trigger competencies_primary_week_guard before update of week_number on public.competencies
  for each row execute function public.competencies_primary_week_guard();

alter table public.competency_week_mappings enable row level security;
grant select, insert, update, delete on public.competency_week_mappings to authenticated;
grant all on public.competency_week_mappings to service_role;

create policy "Staff read week mappings" on public.competency_week_mappings
  for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Editors create week mappings" on public.competency_week_mappings
  for insert to authenticated with check (
    (select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')));
create policy "Editors update week mappings" on public.competency_week_mappings
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')))
  with check ((select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')));
create policy "Editors delete week mappings" on public.competency_week_mappings
  for delete to authenticated using (
    (select public.has_role((select auth.uid()), 'admin')) or (select public.has_role((select auth.uid()), 'editor')));

-- Competency import also brings in revisit weeks (week_mappings: [{ week_number, mapping_type, note }]).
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
  insert into public.competency_week_mappings (competency_id, investigation_number, week_number, mapping_type, note)
  select c.id, i.number, w.week_number, coalesce(nullif(trim(w.mapping_type), ''), 'revisit'), nullif(trim(w.note), '')
  from jsonb_array_elements(payload) item
  join public.competencies c on lower(c.identifier) = lower(trim(item->>'identifier'))
  cross join lateral jsonb_to_recordset(coalesce(item->'week_mappings', '[]'::jsonb)) as w(
    week_number integer, mapping_type text, note text
  )
  join public.investigations i on w.week_number between i.start_week and i.end_week;
  return imported_count;
end $$;
revoke execute on function public.import_competencies(jsonb) from public, anon;
grant execute on function public.import_competencies(jsonb) to authenticated, service_role;
