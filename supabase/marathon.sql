-- Prépa marathon : tables, droits et fonctions. Tout est préfixé « marathon_ » pour ne toucher à rien d'autre.
create schema if not exists marathon_prive;

create table public.marathon_groupes (
  id uuid primary key default gen_random_uuid(), code text not null unique, nom text not null, places int not null default 8);
create table public.marathon_membres (
  user_id uuid primary key references auth.users(id) on delete cascade,
  groupe_id uuid not null references public.marathon_groupes(id) on delete cascade,
  prenom text not null check (char_length(prenom) between 1 and 30));
create index marathon_membres_groupe on public.marathon_membres(groupe_id);
create table public.marathon_etats (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 200000));
create table public.marathon_courses (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (id ~ '^c[0-9]{1,20}$'), data jsonb not null check (pg_column_size(data) < 60000),
  primary key (user_id, id));
create table public.marathon_partages (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 4000), maj timestamptz not null default now());

create function marathon_prive.mon_groupe() returns uuid language sql stable security definer set search_path = '' as
$$ select groupe_id from public.marathon_membres where user_id = (select auth.uid()) $$;
create function marathon_prive.du_groupe(u uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.marathon_membres a join public.marathon_membres b using (groupe_id) where a.user_id = (select auth.uid()) and b.user_id = u) $$;
revoke all on schema marathon_prive from public, anon;
grant usage on schema marathon_prive to authenticated;
revoke all on all functions in schema marathon_prive from public, anon;
grant execute on all functions in schema marathon_prive to authenticated;

alter table public.marathon_groupes enable row level security;
alter table public.marathon_membres enable row level security;
alter table public.marathon_etats enable row level security;
alter table public.marathon_courses enable row level security;
alter table public.marathon_partages enable row level security;
revoke all on public.marathon_groupes, public.marathon_membres, public.marathon_etats, public.marathon_courses, public.marathon_partages from public, anon, authenticated;
grant select on public.marathon_membres to authenticated;
grant select, insert, update, delete on public.marathon_etats, public.marathon_courses, public.marathon_partages to authenticated;
grant select, insert, update, delete on public.marathon_groupes, public.marathon_membres to service_role;

create policy "les membres de mon groupe" on public.marathon_membres for select to authenticated using (groupe_id = (select marathon_prive.mon_groupe()));
create policy "mon etat" on public.marathon_etats for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "mes courses" on public.marathon_courses for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "voir les partages du groupe" on public.marathon_partages for select to authenticated using (marathon_prive.du_groupe(user_id));
create policy "ecrire mon partage" on public.marathon_partages for insert to authenticated with check (user_id = (select auth.uid()));
create policy "changer mon partage" on public.marathon_partages for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "retirer mon partage" on public.marathon_partages for delete to authenticated using (user_id = (select auth.uid()));

-- Rejoindre le groupe avec le code, une fois connecté. Le verrou empêche de dépasser le nombre de places.
create function public.marathon_rejoindre(p_code text, p_prenom text) returns boolean language plpgsql security definer set search_path = '' as $$
declare g public.marathon_groupes; u uuid := auth.uid();
begin
  if u is null then return false; end if;
  select * into g from public.marathon_groupes where code = upper(trim(p_code)) for update;
  if g.id is null then return false; end if;
  if not exists (select 1 from public.marathon_membres where user_id = u) and (select count(*) from public.marathon_membres where groupe_id = g.id) >= g.places then return false; end if;
  insert into public.marathon_membres (user_id, groupe_id, prenom) values (u, g.id, left(trim(p_prenom), 30))
    on conflict (user_id) do update set groupe_id = excluded.groupe_id, prenom = excluded.prenom;
  return true;
end $$;
-- Tout effacer : courses, réglages, partage et place dans le groupe.
create function public.marathon_effacer() returns void language sql security definer set search_path = '' as $$
  delete from public.marathon_courses where user_id = (select auth.uid());
  delete from public.marathon_etats where user_id = (select auth.uid());
  delete from public.marathon_partages where user_id = (select auth.uid());
  delete from public.marathon_membres where user_id = (select auth.uid());
$$;
revoke all on function public.marathon_rejoindre(text, text), public.marathon_effacer() from public, anon;
grant execute on function public.marathon_rejoindre(text, text), public.marathon_effacer() to authenticated;
