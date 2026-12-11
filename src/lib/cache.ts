import { unstable_cache } from "next/cache";

/**
 * Cache serveur partagé entre utilisateurs (Data Cache de Next / Vercel), pour
 * alléger la base Supabase : une requête identique pour tous n'est faite
 * qu'une fois par période, au lieu d'une fois par page ouverte.
 *
 * À n'utiliser que pour des données identiques pour tous ceux qui les lisent :
 * - « referentiel » : postes, paramètres, corps d'état, lots (lisibles par tout
 *   profil validé) ; vidé quand l'admin les modifie (route /api/cache) ;
 * - « chantiers » : état des 387 sites, évolution, remplissage, lus seulement
 *   par l'UG et l'admin, qui voient tous les sites ; quelques dizaines de
 *   secondes de décalage au plus.
 *
 * La requête est faite avec la session de l'utilisateur qui ouvre la page
 * quand le cache est vide ou périmé ; l'appeler toujours après le contrôle
 * du profil (exigerRole).
 */
export const TAGS_CACHE = { referentiel: "referentiel", chantiers: "chantiers" } as const;
export type TagCache = (typeof TAGS_CACHE)[keyof typeof TAGS_CACHE];

export const DUREES_CACHE: Record<TagCache, number> = { referentiel: 300, chantiers: 60 };

/** Résultat de `charger` mis en cache sous `cle` (une erreur levée n'est jamais mise en cache). */
export function enCache<T>(cle: string, tag: TagCache, charger: () => Promise<T>): Promise<T> {
  return unstable_cache(charger, ["pateb", cle], { revalidate: DUREES_CACHE[tag], tags: [tag] })();
}

/**
 * Requête Supabase mise en cache quand elle réussit. En cas d'erreur (base pas
 * encore migrée, coupure), la requête est refaite sans cache pour que la page
 * affiche l'erreur comme avant, et rien n'est mis en cache.
 */
export async function requeteEnCache<D, E>(
  cle: string,
  tag: TagCache,
  requete: () => PromiseLike<{ data: D; error: E }>
): Promise<{ data: D; error: E | null }> {
  try {
    const data = await enCache(cle, tag, async () => {
      const r = await requete();
      if (r.error) throw r.error;
      return r.data;
    });
    return { data, error: null };
  } catch {
    return await requete();
  }
}
