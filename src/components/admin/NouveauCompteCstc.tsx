"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, RefreshCw, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { identifiantValide, normaliserIdentifiant, pinValide } from "@/lib/identifiants";

type Site = { id: string; code: string; nom: string };

/** Code PIN aléatoire à 6 chiffres. */
export function genererPin(): string {
  const v = new Uint32Array(1);
  crypto.getRandomValues(v);
  return String(v[0] % 1_000_000).padStart(6, "0");
}

/**
 * Création d'un compte CSTC : site, identifiant (proposé d'après le code du
 * site), code PIN (généré), nom et téléphone. Les accès sont affichés une
 * fois, à transmettre au CSTC.
 */
export function NouveauCompteCstc({ sites, sitesAvecCstc }: { sites: Site[]; sitesAvecCstc: Set<string> }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [siteId, setSiteId] = useState("");
  const [identifiant, setIdentifiant] = useState("");
  const [pin, setPin] = useState(genererPin);
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [cree, setCree] = useState<{ identifiant: string; pin: string; site: string } | null>(null);

  const site = useMemo(() => sites.find((s) => s.id === siteId), [sites, siteId]);
  const choisirSite = (id: string) => {
    setSiteId(id);
    const s = sites.find((x) => x.id === id);
    if (s && (!identifiant || identifiant.startsWith("cstc-"))) setIdentifiant(`cstc-${s.code.toLowerCase()}`);
  };

  async function creer() {
    const id = normaliserIdentifiant(identifiant);
    if (!identifiantValide(id)) return setErreur("Identifiant : minuscules, chiffres et tirets, 3 à 40 caractères.");
    if (!pinValide(pin)) return setErreur("Le code PIN doit comporter 6 chiffres.");
    setEnvoi(true);
    setErreur(null);
    const { error } = await createClient().rpc("chantierci_admin_creer_cstc", {
      p_identifiant: id,
      p_pin: pin,
      p_nom: nom,
      p_telephone: telephone,
      p_site: siteId || null,
    });
    setEnvoi(false);
    if (error) return setErreur(error.message);
    setCree({ identifiant: id, pin, site: site ? `${site.code} · ${site.nom}` : "aucun site" });
    setSiteId("");
    setIdentifiant("");
    setNom("");
    setTelephone("");
    setPin(genererPin());
    router.refresh();
  }

  if (!ouvert)
    return (
      <button type="button" onClick={() => setOuvert(true)} className="bouton-principal inline-flex items-center gap-1.5">
        <UserPlus className="h-4 w-4" /> Nouveau compte CSTC
      </button>
    );

  return (
    <section className="carte space-y-3 p-4">
      <h3 className="flex items-center gap-2 font-bold">
        <UserPlus className="h-4 w-4" /> Nouveau compte CSTC
      </h3>
      {cree && (
        <div className="rounded-carte border border-succes/40 bg-succes-clair p-3 text-sm">
          <p className="font-semibold text-succes">Compte créé. À transmettre au CSTC ({cree.site}) :</p>
          <p className="mt-1 font-mono text-base">
            Identifiant : <strong>{cree.identifiant}</strong> · Code PIN : <strong>{cree.pin}</strong>
          </p>
          <p className="mt-1 text-xs text-texte-2">Le code PIN ne sera plus affiché ensuite ; il pourra être remplacé depuis la liste des comptes.</p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="lg:col-span-3">
          <span className="etiquette">Site suivi</span>
          <select value={siteId} onChange={(e) => choisirSite(e.target.value)} className="champ py-2">
            <option value="">Choisir le site…</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.nom}
                {sitesAvecCstc.has(s.id) ? " (a déjà un CSTC)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="etiquette">Identifiant de connexion</span>
          <input value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} placeholder="cstc-l19-02" className="champ py-2 font-mono" />
        </label>
        <label>
          <span className="etiquette">Code PIN (6 chiffres)</span>
          <span className="flex gap-2">
            <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" className="champ py-2 font-mono" />
            <button type="button" onClick={() => setPin(genererPin())} className="bouton-secondaire px-2" title="Générer un autre code" aria-label="Générer un autre code PIN">
              <RefreshCw className="h-4 w-4" />
            </button>
          </span>
        </label>
        <span />
        <label>
          <span className="etiquette">Nom (président ou référent du comité)</span>
          <input value={nom} onChange={(e) => setNom(e.target.value)} className="champ py-2" />
        </label>
        <label>
          <span className="etiquette">Téléphone</span>
          <input value={telephone} onChange={(e) => setTelephone(e.target.value)} inputMode="tel" className="champ py-2" />
        </label>
      </div>
      {erreur && <p className="text-sm font-semibold text-danger">{erreur}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={creer} disabled={envoi || !identifiant} className="bouton-principal inline-flex items-center gap-1.5">
          {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Créer le compte
        </button>
        <button type="button" onClick={() => setOuvert(false)} className="bouton-secondaire">
          Fermer
        </button>
      </div>
    </section>
  );
}
