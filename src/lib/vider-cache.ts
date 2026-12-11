"use client";

import type { TagCache } from "./cache";

/**
 * Après une modification de l'admin : vide le cache serveur concerné (voir
 * src/lib/cache.ts). Sans effet bloquant si l'appel échoue : le cache se
 * renouvelle de toute façon en quelques minutes.
 */
export async function viderCache(...tags: TagCache[]) {
  try {
    await fetch("/api/cache", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tags }) });
  } catch {
    // ignoré
  }
}
