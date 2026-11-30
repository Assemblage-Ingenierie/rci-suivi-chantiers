-- ============================================================================
-- STAGIAIRES UG (2/2) — droits du rôle « ug_stagiaire »
--
-- - Sites : uniquement ceux qui lui sont affectés (comme un contrôleur MOE),
--   sans limite de nombre.
-- - Formulaires : il remplit la fiche UG de ses sites, ne voit que les fiches
--   UG de ses sites (pas les rapports MOE ni les signalements CSTC : constat
--   indépendant) et ne modifie que les siennes.
-- - Inscription : rôle demandable à la création du compte (validation admin).
--
-- À exécuter APRÈS 20261203100000_role_stagiaire_ug.sql. Rejouable.
-- ============================================================================

-- Sites accessibles : le stagiaire UG voit ses affectations.
create or replace function chantierci_private.sites_accessibles()
returns setof uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_role public.chantierci_role := chantierci_private.user_role();
begin
  if v_role in ('admin', 'ug') then
    return query select s.id from public.chantierci_sites s;
  elsif v_role = 'moe_chef' then
    return query select s.id from public.chantierci_sites s
                 where s.lot_moe_id = chantierci_private.user_lot_moe();
  elsif v_role in ('moe_controleur', 'cstc', 'ug_stagiaire') then
    return query select a.site_id from public.chantierci_affectations a
                 where a.profile_id = (select auth.uid());
  end if;
end;
$$;

-- Affectations : CSTC (1 site), contrôleurs MOE et stagiaires UG.
create or replace function chantierci_private.verifier_affectation()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_role public.chantierci_role;
begin
  select role into v_role from public.chantierci_profiles where id = new.profile_id;
  if v_role is null or v_role::text not in ('cstc', 'moe_controleur', 'ug_stagiaire') then
    raise exception 'Seuls les CSTC, les contrôleurs MOE et les stagiaires UG sont affectés à des sites (rôle : %)', v_role;
  end if;
  if v_role = 'cstc' and exists (
    select 1 from public.chantierci_affectations
    where profile_id = new.profile_id and site_id <> new.site_id
  ) then
    raise exception 'Un CSTC ne peut être chargé que d''un seul site';
  end if;
  return new;
end;
$$;
comment on table public.chantierci_affectations is
  'Sites dont un CSTC (1 au plus), un contrôleur MOE ou un stagiaire UG est chargé.';

-- Saisie : le stagiaire UG remplit la fiche UG de ses sites.
create or replace function chantierci_private.peut_saisir(p_site uuid, p_source public.chantierci_source_formulaire)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_role public.chantierci_role := chantierci_private.user_role();
begin
  if v_role is null then
    return false;
  elsif v_role = 'admin' then
    return true;
  elsif v_role = 'ug' then
    return p_source = 'ug';
  elsif v_role = 'ug_stagiaire' then
    return p_source = 'ug' and p_site in (select chantierci_private.sites_accessibles());
  elsif v_role = 'cstc' then
    return p_source = 'cstc' and p_site in (select chantierci_private.sites_accessibles());
  elsif v_role in ('moe_controleur', 'moe_chef') then
    return p_source = 'moe' and p_site in (select chantierci_private.sites_accessibles());
  end if;
  return false;
end;
$$;

-- Modification : le stagiaire UG modifie ses propres fiches.
create or replace function chantierci_private.peut_modifier_visite(p_visite uuid)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_role public.chantierci_role := chantierci_private.user_role();
  v public.chantierci_visites;
  v_lot_moe smallint;
  v_delai numeric;
begin
  if v_role is null then
    return false;
  end if;
  select * into v from public.chantierci_visites where id = p_visite;
  if not found then
    return false;
  end if;
  if v_role = 'admin' then
    return true;
  elsif v_role = 'cstc' then
    select coalesce(max(valeur), 3) into v_delai
    from public.chantierci_parametres where cle = 'delai_correction_cstc_jours';
    return v.source = 'cstc' and v.auteur_id = (select auth.uid())
       and now() <= v.created_at + make_interval(days => v_delai::int);
  elsif v_role = 'moe_controleur' then
    return v.source = 'moe' and v.auteur_id = (select auth.uid());
  elsif v_role = 'moe_chef' then
    select lot_moe_id into v_lot_moe from public.chantierci_sites where id = v.site_id;
    return v.source = 'moe' and v_lot_moe = chantierci_private.user_lot_moe();
  elsif v_role in ('ug', 'ug_stagiaire') then
    return v.source = 'ug' and v.auteur_id = (select auth.uid());
  end if;
  return false;
end;
$$;

-- Lecture des formulaires : le stagiaire UG ne voit que les fiches UG de ses sites.
drop policy if exists "chantierci_visites_select" on public.chantierci_visites;
create policy "chantierci_visites_select" on public.chantierci_visites
  for select to authenticated
  using (
    site_id in (select chantierci_private.sites_accessibles())
    and (
      (select chantierci_private.user_role()) in ('admin', 'ug')
      or ((select chantierci_private.user_role()) = 'cstc' and source = 'cstc')
      or ((select chantierci_private.user_role()) in ('moe_controleur', 'moe_chef') and source = 'moe')
      or ((select chantierci_private.user_role()) = 'ug_stagiaire' and source = 'ug')
    )
  );

-- Affectations visibles : le chef de mission MOE ne voit que celles des
-- contrôleurs MOE et des CSTC de son lot, pas celles des stagiaires UG.
create or replace function chantierci_private.role_du_profil(p_profil uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select role::text from public.chantierci_profiles where id = p_profil;
$$;
revoke all on function chantierci_private.role_du_profil(uuid) from public;
grant execute on function chantierci_private.role_du_profil(uuid) to authenticated;

drop policy if exists "chantierci_affectations_select" on public.chantierci_affectations;
create policy "chantierci_affectations_select" on public.chantierci_affectations
  for select to authenticated
  using (
    profile_id = (select auth.uid())
    or (
      (select chantierci_private.user_role()) in ('admin', 'ug')
      and site_id in (select chantierci_private.sites_accessibles())
    )
    or (
      (select chantierci_private.user_role()) = 'moe_chef'
      and site_id in (select chantierci_private.sites_accessibles())
      and chantierci_private.role_du_profil(profile_id) in ('moe_controleur', 'cstc')
    )
  );

-- Inscription : « stagiaire UG » peut être demandé (compte en attente de validation).
drop policy if exists "chantierci_profiles_insert" on public.chantierci_profiles;
create policy "chantierci_profiles_insert" on public.chantierci_profiles
  for insert to authenticated
  with check (
    (
      id = (select auth.uid())
      and statut_compte = 'en_attente'
      and role in ('moe_controleur', 'moe_chef', 'ug', 'ug_stagiaire')
      and lot_moe_id is null
      and identifiant is null
    )
    or (select chantierci_private.user_role()) = 'admin'
  );
