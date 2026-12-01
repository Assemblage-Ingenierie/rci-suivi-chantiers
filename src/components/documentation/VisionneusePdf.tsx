"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, ExternalLink, Loader2, Minus, Plus, X } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";

/**
 * Aperçu d'un PDF dans l'application (pdf.js : fonctionne aussi sur Android et
 * iPhone, où un PDF intégré ne s'affiche pas). Le téléchargement n'a lieu que
 * si l'utilisateur clique sur « Télécharger ».
 */
export function VisionneusePdf({
  url,
  titre,
  urlTelechargement,
  fermer,
}: {
  /** Adresse du PDF (route /documents/…). */
  url: string;
  titre: string;
  urlTelechargement: string;
  fermer: () => void;
}) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const zone = useRef<HTMLDivElement>(null);
  const [largeur, setLargeur] = useState(0);

  useEffect(() => {
    let annule = false;
    let charge: PDFDocumentProxy | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.js", import.meta.url).toString();
        // isEvalSupported: false — parade officielle à la faille CVE-2024-4367 des versions 3.x.
        const d = await pdfjs.getDocument({ url, isEvalSupported: false, disableRange: true, disableStream: true }).promise;
        charge = d;
        if (annule) d.destroy();
        else setDoc(d);
      } catch {
        if (!annule) setErreur("Impossible d'afficher ce document. Essayez « Nouvel onglet » ou « Télécharger ».");
      }
    })();
    return () => {
      annule = true;
      charge?.destroy();
    };
  }, [url]);

  // Largeur disponible (pages ajustées à la largeur, puis zoom).
  useEffect(() => {
    const el = zone.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setLargeur(el.clientWidth));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer();
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(z * 1.25, 5));
      if (e.key === "-") setZoom((z) => Math.max(z / 1.25, 0.5));
    };
    window.addEventListener("keydown", touche);
    const defilement = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", touche);
      document.body.style.overflow = defilement;
    };
  }, [fermer]);

  // Marge pour la barre de défilement verticale (sinon une barre horizontale apparaît à 100 %).
  const largeurPage = Math.max(0, (largeur - 40) * zoom);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col bg-neutral-800" role="dialog" aria-modal="true" aria-label={titre}>
      <div className="flex flex-wrap items-center gap-2 bg-surface px-3 py-2 text-texte shadow">
        <p className="min-w-0 basis-full truncate text-sm font-semibold sm:basis-0 sm:flex-1" title={titre}>
          {titre}
          {doc && doc.numPages > 1 && <span className="ml-2 font-normal text-texte-2">{doc.numPages} pages</span>}
        </p>
        <div className="flex items-center rounded-full ring-1 ring-bordure">
          <button type="button" onClick={() => setZoom((z) => Math.max(z / 1.25, 0.5))} className="rounded-l-full p-1.5 hover:bg-surface-2" aria-label="Réduire">
            <Minus className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setZoom(1)} className="w-14 text-center text-xs tabular-nums hover:bg-surface-2" title="Ajuster à la largeur">
            {Math.round(zoom * 100)} %
          </button>
          <button type="button" onClick={() => setZoom((z) => Math.min(z * 1.25, 5))} className="rounded-r-full p-1.5 hover:bg-surface-2" aria-label="Agrandir">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <a href={urlTelechargement} className="bouton-principal !px-3 !py-1.5 text-sm">
          <Download className="h-4 w-4" /> Télécharger
        </a>
        <a href={url} target="_blank" rel="noreferrer" className="bouton-secondaire hidden !px-3 !py-1.5 text-sm sm:inline-flex">
          <ExternalLink className="h-4 w-4" /> Nouvel onglet
        </a>
        <button type="button" onClick={fermer} className="ml-auto rounded-full p-1.5 hover:bg-surface-2 sm:ml-0" aria-label="Fermer">
          <X className="h-6 w-6" />
        </button>
      </div>

      <div ref={zone} className="min-h-0 flex-1 overflow-auto p-3" onClick={(e) => e.target === e.currentTarget && fermer()}>
        {erreur ? (
          <p className="mx-auto mt-10 max-w-md rounded-carte bg-surface p-4 text-center text-sm">{erreur}</p>
        ) : !doc || !largeurPage ? (
          <p className="mt-16 flex items-center justify-center gap-2 text-sm text-white/80">
            <Loader2 className="h-5 w-5 animate-spin" /> Chargement du document…
          </p>
        ) : (
          <div className="mx-auto flex w-max flex-col gap-3">
            {Array.from({ length: doc.numPages }, (_, i) => (
              <PagePdf key={i} doc={doc} numero={i + 1} largeur={largeurPage} />
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/** Une page, dessinée quand elle approche de l'écran (les longs documents restent légers). */
function PagePdf({ doc, numero, largeur }: { doc: PDFDocumentProxy; numero: number; largeur: number }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(Math.SQRT2);
  const [visible, setVisible] = useState(numero <= 2);
  const cadre = useRef<HTMLDivElement>(null);

  useEffect(() => {
    doc.getPage(numero).then((p) => {
      const v = p.getViewport({ scale: 1 });
      setRatio(v.height / v.width);
    });
  }, [doc, numero]);

  useEffect(() => {
    const el = cadre.current;
    if (!el || visible) return;
    const obs = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setVisible(true), { rootMargin: "800px" });
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible]);

  // Une seule opération de dessin à la fois par page (un zoom annule la précédente).
  const tache = useRef<{ cancel: () => void } | null>(null);
  useEffect(() => {
    if (!visible) return;
    let fini = false;
    const t = setTimeout(async () => {
      const canvas = toile.current;
      if (!canvas || fini) return;
      const page = await doc.getPage(numero);
      if (fini) return;
      const base = page.getViewport({ scale: 1 });
      // Netteté : densité de l'écran, plafonnée pour rester raisonnable en mémoire.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vue = page.getViewport({ scale: Math.min((largeur / base.width) * dpr, 4096 / base.width) });
      tache.current?.cancel();
      canvas.width = Math.floor(vue.width);
      canvas.height = Math.floor(vue.height);
      const rendu = page.render({ canvasContext: canvas.getContext("2d")!, viewport: vue });
      tache.current = rendu;
      await rendu.promise.catch(() => {});
    }, 80);
    return () => {
      fini = true;
      clearTimeout(t);
      tache.current?.cancel();
    };
  }, [visible, doc, numero, largeur]);

  return (
    <div ref={cadre} className="bg-white shadow-lg" style={{ width: largeur, height: largeur * ratio }}>
      {visible && <canvas ref={toile} className="block h-full w-full" aria-label={`Page ${numero}`} />}
    </div>
  );
}
