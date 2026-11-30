-- ============================================================================
-- Documentation du projet (CCTP, plans types) et plans de masse des sites
-- ============================================================================
-- Bucket Storage privé « chantierci-documents » :
--   documentation/<fichier>.pdf|.jpg   CCTP et plans types (+ vignettes)
--   plans-masse/<code site>.pdf|.jpg   plan de masse de chaque site (+ vignette)
-- Lecture : tous les profils actifs sauf le CSTC (MOE, stagiaires UG, UG, admin).
-- Dépôt, remplacement, suppression : admin uniquement.
-- Les fichiers sont servis par l'application (route /documents/…), qui crée
-- une adresse signée avec la session de l'utilisateur : ces règles s'appliquent.
-- ============================================================================

do $$
begin
  if exists (select 1 from information_schema.tables
             where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('chantierci-documents', 'chantierci-documents', false, 26214400,
            array['application/pdf', 'image/jpeg', 'image/png'])
    on conflict (id) do update
      set public = false,
          file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;

    execute 'drop policy if exists "chantierci_documents_select" on storage.objects';
    execute 'drop policy if exists "chantierci_documents_insert" on storage.objects';
    execute 'drop policy if exists "chantierci_documents_update" on storage.objects';
    execute 'drop policy if exists "chantierci_documents_delete" on storage.objects';

    execute $p$
      create policy "chantierci_documents_select" on storage.objects
        for select to authenticated
        using (
          bucket_id = 'chantierci-documents'
          and (select chantierci_private.user_role())
              in ('admin', 'ug', 'ug_stagiaire', 'moe_controleur', 'moe_chef')
        )
    $p$;
    execute $p$
      create policy "chantierci_documents_insert" on storage.objects
        for insert to authenticated
        with check (
          bucket_id = 'chantierci-documents'
          and (select chantierci_private.user_role()) = 'admin'
        )
    $p$;
    execute $p$
      create policy "chantierci_documents_update" on storage.objects
        for update to authenticated
        using (
          bucket_id = 'chantierci-documents'
          and (select chantierci_private.user_role()) = 'admin'
        )
    $p$;
    execute $p$
      create policy "chantierci_documents_delete" on storage.objects
        for delete to authenticated
        using (
          bucket_id = 'chantierci-documents'
          and (select chantierci_private.user_role()) = 'admin'
        )
    $p$;
  end if;
end $$;
