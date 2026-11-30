-- ============================================================================
-- ADMINISTRATION (étape 3) — comptes CSTC créés par l'admin
--
-- Les CSTC n'ont pas d'email : l'admin crée leur compte (identifiant + code
-- PIN à 6 chiffres) depuis l'application. Supabase Auth exige un email : le
-- compte reçoit l'email technique <identifiant>@cstc.pateb.invalid (jamais
-- utilisé pour écrire, voir src/lib/identifiants.ts).
--
-- Deux fonctions réservées à l'admin (vérifié dans la fonction), exécutées
-- avec les droits du propriétaire pour écrire dans auth.users — comme le
-- script des comptes de test — sans clé « service_role » côté application :
--   - chantierci_admin_creer_cstc : compte + profil actif + site affecté ;
--   - chantierci_admin_pin_cstc   : nouveau code PIN d'un CSTC.
--
-- Le reste de l'administration (affectations, sites, lots, entreprises,
-- poids, paramètres) passe par les tables, déjà ouvertes à l'admin (RLS).
-- À exécuter APRÈS 20261203100100_stagiaires_ug.sql. Rejouable.
-- ============================================================================

create or replace function public.chantierci_admin_creer_cstc(
  p_identifiant text, p_pin text, p_nom text, p_telephone text, p_site uuid
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_identifiant text := lower(btrim(p_identifiant));
  v_email text;
  v_id uuid := gen_random_uuid();
begin
  if coalesce(chantierci_private.user_role()::text, '') <> 'admin' then
    raise exception 'Réservé à l''administrateur';
  end if;
  if v_identifiant !~ '^[a-z0-9][a-z0-9-]{2,39}$' then
    raise exception 'Identifiant invalide : minuscules, chiffres et tirets, 3 à 40 caractères';
  end if;
  if p_pin !~ '^[0-9]{6}$' then
    raise exception 'Le code PIN doit comporter 6 chiffres';
  end if;
  v_email := v_identifiant || '@cstc.pateb.invalid';
  if exists (select 1 from public.chantierci_profiles where identifiant = v_identifiant)
     or exists (select 1 from auth.users where email = v_email) then
    raise exception 'L''identifiant « % » est déjà utilisé', v_identifiant;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_pin, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('nom_complet', coalesce(p_nom, '')),
    now(), now(), '', '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email', now(), now(), now()
  );
  insert into public.chantierci_profiles (id, nom_complet, email, identifiant, telephone, role, statut_compte)
  values (v_id, coalesce(btrim(p_nom), ''), '', v_identifiant, coalesce(btrim(p_telephone), ''), 'cstc', 'actif');
  if p_site is not null then
    insert into public.chantierci_affectations (profile_id, site_id) values (v_id, p_site);
  end if;
  return v_id;
end;
$$;
comment on function public.chantierci_admin_creer_cstc(text, text, text, text, uuid) is
  'Admin : crée un compte CSTC (identifiant + code PIN), actif, avec son site.';
revoke all on function public.chantierci_admin_creer_cstc(text, text, text, text, uuid) from public, anon;
grant execute on function public.chantierci_admin_creer_cstc(text, text, text, text, uuid) to authenticated;

create or replace function public.chantierci_admin_pin_cstc(p_profil uuid, p_pin text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(chantierci_private.user_role()::text, '') <> 'admin' then
    raise exception 'Réservé à l''administrateur';
  end if;
  if p_pin !~ '^[0-9]{6}$' then
    raise exception 'Le code PIN doit comporter 6 chiffres';
  end if;
  if not exists (select 1 from public.chantierci_profiles where id = p_profil and role = 'cstc') then
    raise exception 'Ce compte n''est pas un compte CSTC';
  end if;
  update auth.users
  set encrypted_password = extensions.crypt(p_pin, extensions.gen_salt('bf')), updated_at = now()
  where id = p_profil;
end;
$$;
comment on function public.chantierci_admin_pin_cstc(uuid, text) is 'Admin : nouveau code PIN d''un compte CSTC.';
revoke all on function public.chantierci_admin_pin_cstc(uuid, text) from public, anon;
grant execute on function public.chantierci_admin_pin_cstc(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- Montants des postes modifiés par l'admin : l'avancement enregistré de tous
-- les formulaires est recalculé.
-- ----------------------------------------------------------------------------
create or replace function chantierci_private.postes_recalcul_avancement()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.chantierci_visites v
  set avancement = chantierci_private.avancement_site(v.postes, s.electricite, s.type_latrines)
  from public.chantierci_sites s
  where s.id = v.site_id and v.source in ('moe', 'ug')
    and v.avancement is distinct from chantierci_private.avancement_site(v.postes, s.electricite, s.type_latrines);
  return null;
end;
$$;
revoke all on function chantierci_private.postes_recalcul_avancement() from public;

drop trigger if exists chantierci_postes_recalcul_avancement on public.chantierci_postes;
create trigger chantierci_postes_recalcul_avancement
  after insert or update or delete on public.chantierci_postes
  for each statement execute function chantierci_private.postes_recalcul_avancement();

-- Poids des lots recalculés d'après les montants DQE de leurs sites (bouton de l'admin).
create or replace function public.chantierci_admin_recalculer_poids_lots()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(chantierci_private.user_role()::text, '') <> 'admin' then
    raise exception 'Réservé à l''administrateur';
  end if;
  update public.chantierci_lots l
  set poids = coalesce((
    select sum(chantierci_private.montant_site(s.electricite, s.type_latrines))
    from public.chantierci_sites s where s.lot_id = l.id and s.actif), 0);
end;
$$;
revoke all on function public.chantierci_admin_recalculer_poids_lots() from public, anon;
grant execute on function public.chantierci_admin_recalculer_poids_lots() to authenticated;
