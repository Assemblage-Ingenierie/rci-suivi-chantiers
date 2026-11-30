-- ============================================================================
-- STAGIAIRES UG (1/2) — nouveau rôle « ug_stagiaire »
--
-- Stagiaires de l'unité de gestion chargés de la collecte : ils ne voient et
-- ne remplissent les fiches UG que de leurs sites (affectations). Les droits
-- sont dans 20261203100100_stagiaires_ug.sql.
--
-- Fichier séparé : une nouvelle valeur d'énumération doit être validée avant
-- d'être utilisée. Exécuter CE fichier seul, PUIS le suivant. Rejouable.
-- ============================================================================

alter type public.chantierci_role add value if not exists 'ug_stagiaire' after 'ug';
