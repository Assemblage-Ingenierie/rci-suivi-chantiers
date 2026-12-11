"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2, MapPin, Pencil, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { viderCache } from "@/lib/vider-cache";
import { LIBELLES_LATRINES, type TypeLatrines } from "@/lib/constants";

export type SiteAdmin = {
  id: string;
  code: string;
  nom: string;
  region: string;
  departement: string;
  localite: string;
  lot_id: number;
  lot_moe_id: number;
  electricite: boolean;
  type_latrines: TypeLatrines;
  latitude: number | null;
  longitude: number | null;
  date_debut: string | null;
  a_verifier: string;
  actif: boolean;
};

const PAR_PAGE = 50;
const dateFr = (d: string | null) => (d ? new Intl.DateTimeFormat("fr-FR").format(new Date(`${d}T00:00:00`)) : "—");

/** Date saisie (JJ/MM/AAAA, JJ-MM-AAAA ou AAAA-MM-JJ) → AAAA-MM-JJ, ou null. */
function lireDate(v: string): string | null {
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

/**
 * Liste des sites (admin) : filtres, modification d'un site (nom, localité,
 * électricité, latrines, début des travaux, position GPS, remarque, actif) et
 * import en une fois des dates de début (une ligne « code ; date » par site).
 */
export function GestionSites({ sites, lots }: { sites: SiteAdmin[]; lots: { id: number; nom: string }[] }) {
  const [recherche, setRecherche] = useState("");
  const [lot, setLot] = useState("");
  const [filtre, setFiltre] = useState<"" | "sans_date" | "sans_gps" | "a_verifier" | "inactifs">("");
  const [edite, setEdite] = useState<string | null>(null);
  const [affiches, setAffiches] = useState(PAR_PAGE);
  const [importOuvert, setImportOuvert] = useState(false);

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return sites.filter(
      (s) =>
        (!lot || s.lot_id === Number(lot)) &&
        (!q || `${s.code} ${s.nom} ${s.localite} ${s.departement}`.toLowerCase().includes(q)) &&
        (filtre !== "sans_date" || !s.date_debut) &&
        (filtre !== "sans_gps" || s.latitude === null) &&
        (filtre !== "a_verifier" || s.a_verifier) &&
        (filtre !== "inactifs" || !s.actif)
    );
  }, [sites, recherche, lot, filtre]);
  const compte = (f: (s: SiteAdmin) => boolean) => sites.filter(f).length;

  return (
    <div className="space-y-3">
      <div className="carte flex flex-wrap items-end gap-3 p-3">
        <label className="min-w-[14rem] flex-1">
          <span className="etiquette">Recherche</span>
          <span className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-texte-3" />
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom, code, localité…" className="champ py-1.5 pl-9" />
          </span>
        </label>
        <label>
          <span className="etiquette">Lot de travaux</span>
          <select value={lot} onChange={(e) => setLot(e.target.value)} className="champ w-auto py-1.5">
            <option value="">Tous</option>
            {lots.map((l) => (
              <option key={l.id} value={l.id}>
                {l.id} · {l.nom}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="etiquette">Afficher</span>
          <select value={filtre} onChange={(e) => setFiltre(e.target.value as typeof filtre)} className="champ w-auto py-1.5">
            <option value="">Tous les sites ({sites.length})</option>
            <option value="sans_date">Sans date de début ({compte((s) => !s.date_debut)})</option>
            <option value="sans_gps">Sans position GPS ({compte((s) => s.latitude === null)})</option>
            <option value="a_verifier">Avec une remarque ({compte((s) => !!s.a_verifier)})</option>
            <option value="inactifs">Désactivés ({compte((s) => !s.actif)})</option>
          </select>
        </label>
        <button type="button" onClick={() => setImportOuvert(!importOuvert)} className="bouton-secondaire inline-flex items-center gap-1.5 py-1.5">
          <CalendarPlus className="h-4 w-4" /> Importer des dates de début
        </button>
      </div>

      {importOuvert && <ImportDates sites={sites} fermer={() => setImportOuvert(false)} />}

      <p className="text-sm text-texte-2">
        {liste.length} site{liste.length > 1 ? "s" : ""} sur {sites.length}
      </p>
      <div className="carte overflow-x-auto">
        <table className="w-full min-w-[60rem] text-left text-sm">
          <thead className="border-b border-bordure bg-surface-2 text-xs uppercase tracking-wide text-texte-2">
            <tr>
              <th className="px-3 py-2">Code</th>
              <th className="px-3 py-2">Établissement</th>
              <th className="px-3 py-2">Localité</th>
              <th className="px-3 py-2">Électricité · latrines</th>
              <th className="px-3 py-2">Début des travaux</th>
              <th className="px-3 py-2">Position</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-bordure">
            {liste.slice(0, affiches).map((s) => (
              <Fragment key={s.id}>
                <tr className={s.actif ? "" : "opacity-60"}>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{s.code}</td>
                  <td className="px-3 py-2">
                    <span className="font-semibold">{s.nom || "—"}</span>
                    {!s.actif && <span className="ml-2 text-xs text-danger">désactivé</span>}
                    {s.a_verifier && <span className="block text-xs text-alerte">{s.a_verifier}</span>}
                  </td>
                  <td className="px-3 py-2">{s.localite || "—"}</td>
                  <td className="px-3 py-2">
                    {s.electricite ? "Oui" : "Non"} · {LIBELLES_LATRINES[s.type_latrines]}
                  </td>
                  <td className={`px-3 py-2 ${s.date_debut ? "" : "text-texte-3"}`}>{dateFr(s.date_debut)}</td>
                  <td className="px-3 py-2">
                    {s.latitude !== null ? (
                      <span className="inline-flex items-center gap-1 text-xs text-succes">
                        <MapPin className="h-3.5 w-3.5" /> GPS
                      </span>
                    ) : (
                      <span className="text-xs text-alerte">à renseigner</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => setEdite(edite === s.id ? null : s.id)}
                      className="inline-flex items-center gap-1 rounded-champ px-2 py-0.5 text-xs font-semibold text-accent ring-1 ring-bordure hover:bg-surface-2"
                    >
                      <Pencil className="h-3 w-3" /> Modifier
                    </button>
                  </td>
                </tr>
                {edite === s.id && (
                  <tr>
                    <td colSpan={7} className="p-0">
                      <EditionSite site={s} fermer={() => setEdite(null)} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {liste.length > affiches && (
        <button type="button" onClick={() => setAffiches((n) => n + PAR_PAGE)} className="bouton-secondaire w-full">
          Afficher {Math.min(PAR_PAGE, liste.length - affiches)} sites de plus ({liste.length - affiches} restants)
        </button>
      )}
    </div>
  );
}

function EditionSite({ site, fermer }: { site: SiteAdmin; fermer: () => void }) {
  const router = useRouter();
  const [v, setV] = useState({
    nom: site.nom,
    localite: site.localite,
    electricite: site.electricite,
    type_latrines: site.type_latrines,
    date_debut: site.date_debut ?? "",
    latitude: site.latitude === null ? "" : String(site.latitude),
    longitude: site.longitude === null ? "" : String(site.longitude),
    a_verifier: site.a_verifier,
    actif: site.actif,
  });
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const maj = (champ: keyof typeof v, valeur: string | boolean) => setV((x) => ({ ...x, [champ]: valeur }));

  async function enregistrer() {
    const lat = v.latitude.trim() === "" ? null : Number(v.latitude.replace(",", "."));
    const lon = v.longitude.trim() === "" ? null : Number(v.longitude.replace(",", "."));
    if ((lat === null) !== (lon === null)) return setErreur("Renseigner la latitude ET la longitude, ou aucune des deux.");
    if (lat !== null && (Number.isNaN(lat) || lat < 4 || lat > 11 || Number.isNaN(lon!) || lon! < -9 || lon! > -2))
      return setErreur("Position hors de Côte d'Ivoire (latitude 4 à 11, longitude −9 à −2).");
    setEnvoi(true);
    setErreur(null);
    const { error } = await createClient()
      .from("chantierci_sites")
      .update({
        nom: v.nom.trim(),
        localite: v.localite.trim(),
        electricite: v.electricite,
        type_latrines: v.type_latrines,
        date_debut: v.date_debut || null,
        latitude: lat,
        longitude: lon,
        a_verifier: v.a_verifier.trim(),
        actif: v.actif,
      })
      .eq("id", site.id);
    setEnvoi(false);
    if (error) return setErreur(error.message);
    await viderCache("chantiers");
    router.refresh();
    fermer();
  }

  return (
    <div className="space-y-3 bg-surface-2 p-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="lg:col-span-2">
          <span className="etiquette">Établissement</span>
          <input value={v.nom} onChange={(e) => maj("nom", e.target.value)} className="champ py-1.5" />
        </label>
        <label>
          <span className="etiquette">Localité</span>
          <input value={v.localite} onChange={(e) => maj("localite", e.target.value)} className="champ py-1.5" />
        </label>
        <label>
          <span className="etiquette">Début des travaux</span>
          <input type="date" value={v.date_debut} onChange={(e) => maj("date_debut", e.target.value)} className="champ py-1.5" />
        </label>
        <label>
          <span className="etiquette">Type de latrines</span>
          <select value={v.type_latrines} onChange={(e) => maj("type_latrines", e.target.value)} className="champ py-1.5">
            {(Object.keys(LIBELLES_LATRINES) as TypeLatrines[]).map((t) => (
              <option key={t} value={t}>
                {LIBELLES_LATRINES[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" checked={v.electricite} onChange={(e) => maj("electricite", e.target.checked)} /> Site électrifié
        </label>
        <label>
          <span className="etiquette">Latitude</span>
          <input value={v.latitude} onChange={(e) => maj("latitude", e.target.value)} placeholder="7.957878" className="champ py-1.5 font-mono" />
        </label>
        <label>
          <span className="etiquette">Longitude</span>
          <input value={v.longitude} onChange={(e) => maj("longitude", e.target.value)} placeholder="-6.661607" className="champ py-1.5 font-mono" />
        </label>
        <label className="lg:col-span-3">
          <span className="etiquette">Remarque (à vérifier)</span>
          <input value={v.a_verifier} onChange={(e) => maj("a_verifier", e.target.value)} className="champ py-1.5" />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" checked={v.actif} onChange={(e) => maj("actif", e.target.checked)} /> Site actif
        </label>
      </div>
      {(v.electricite !== site.electricite || v.type_latrines !== site.type_latrines) && (
        <p className="text-xs text-alerte">L&apos;avancement de tous les formulaires de ce site sera recalculé avec les montants du DQE correspondants.</p>
      )}
      {!v.actif && site.actif && <p className="text-xs text-alerte">Un site désactivé disparaît des listes, du tableau de bord et des alertes.</p>}
      {erreur && <p className="text-sm font-semibold text-danger">{erreur}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={enregistrer} disabled={envoi} className="bouton-principal inline-flex items-center gap-1.5 py-1.5">
          {envoi && <Loader2 className="h-4 w-4 animate-spin" />} Enregistrer
        </button>
        <button type="button" onClick={fermer} className="bouton-secondaire py-1.5">
          Annuler
        </button>
      </div>
    </div>
  );
}

/** Import des dates de début : une ligne par site, « code ; date » (copier-coller depuis Excel accepté). */
function ImportDates({ sites, fermer }: { sites: SiteAdmin[]; fermer: () => void }) {
  const router = useRouter();
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const parCode = useMemo(() => new Map(sites.map((s) => [s.code.toUpperCase(), s])), [sites]);

  const analyse = useMemo(() => {
    const valides: { site: SiteAdmin; date: string }[] = [];
    const erreurs: string[] = [];
    texte
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((l, i) => {
        const [code, brut] = l.split(/[;\t,]+|\s+/).filter(Boolean);
        const site = code ? parCode.get(code.toUpperCase()) : undefined;
        const date = brut ? lireDate(brut) : null;
        if (!site) erreurs.push(`ligne ${i + 1} : code « ${code ?? ""} » inconnu`);
        else if (!date) erreurs.push(`ligne ${i + 1} : date « ${brut ?? ""} » illisible`);
        else valides.push({ site, date });
      });
    return { valides, erreurs };
  }, [texte, parCode]);

  async function appliquer() {
    setEnvoi(true);
    setMessage(null);
    const supabase = createClient();
    // Une requête par date : les sites qui démarrent le même jour sont mis à jour ensemble.
    const parDate = new Map<string, string[]>();
    for (const { site, date } of analyse.valides) parDate.set(date, [...(parDate.get(date) ?? []), site.id]);
    const erreurs: string[] = [];
    for (const [date, ids] of parDate) {
      const { error } = await supabase.from("chantierci_sites").update({ date_debut: date }).in("id", ids);
      if (error) erreurs.push(error.message);
    }
    setEnvoi(false);
    setMessage(erreurs.length ? `Erreur : ${erreurs[0]}` : `${analyse.valides.length} date(s) de début enregistrée(s).`);
    if (!erreurs.length) {
      setTexte("");
      await viderCache("chantiers");
      router.refresh();
    }
  }

  return (
    <section className="carte space-y-2 p-4">
      <h3 className="font-bold">Importer des dates de début</h3>
      <p className="text-sm text-texte-2">
        Une ligne par site : le code du site puis la date (JJ/MM/AAAA ou AAAA-MM-JJ), séparés par un point-virgule, une
        tabulation ou une espace. Vous pouvez coller deux colonnes copiées depuis Excel.
      </p>
      <textarea
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        rows={6}
        placeholder={"L19-01;15/09/2026\nL19-02;15/09/2026"}
        className="champ font-mono text-sm"
      />
      {texte.trim() && (
        <p className="text-sm">
          <strong className="text-succes">{analyse.valides.length}</strong> ligne(s) reconnue(s)
          {analyse.erreurs.length > 0 && (
            <>
              {" "}· <strong className="text-danger">{analyse.erreurs.length}</strong> à corriger : {analyse.erreurs.slice(0, 5).join(" ; ")}
              {analyse.erreurs.length > 5 ? "…" : ""}
            </>
          )}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={appliquer} disabled={envoi || !analyse.valides.length} className="bouton-principal inline-flex items-center gap-1.5 py-1.5">
          {envoi && <Loader2 className="h-4 w-4 animate-spin" />} Enregistrer {analyse.valides.length || ""} date(s)
        </button>
        <button type="button" onClick={fermer} className="bouton-secondaire py-1.5">
          Fermer
        </button>
        {message && <span className={`text-sm font-semibold ${message.startsWith("Erreur") ? "text-danger" : "text-succes"}`}>{message}</span>}
      </div>
    </section>
  );
}
