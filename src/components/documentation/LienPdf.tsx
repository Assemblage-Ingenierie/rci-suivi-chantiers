"use client";

import { useCallback, useState } from "react";
import { VisionneusePdf } from "./VisionneusePdf";

/**
 * Lien vers un PDF de la documentation : un clic ouvre l'aperçu dans
 * l'application (Ctrl/Cmd + clic ou clic milieu : nouvel onglet, comme un lien).
 */
export function LienPdf({
  href,
  titre,
  className,
  title,
  children,
}: {
  /** Route /documents/….pdf */
  href: string;
  titre: string;
  className?: string;
  title?: string;
  children: React.ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false);
  const fermer = useCallback(() => setOuvert(false), []);
  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        title={title}
        className={className}
        onClick={(e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          setOuvert(true);
        }}
      >
        {children}
      </a>
      {ouvert && <VisionneusePdf url={href} titre={titre} urlTelechargement={`${href}?telecharger=1`} fermer={fermer} />}
    </>
  );
}
