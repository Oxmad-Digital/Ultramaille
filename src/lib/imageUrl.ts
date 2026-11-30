import { getR2PublicUrl } from "@/lib/r2";

// Origine et préfixe de chemin des images R2, ou null si R2_PUBLIC_URL est absente
// ou invalide : aucune URL n'est alors acceptée.
function r2Target() {
  try {
    const base = new URL(getR2PublicUrl());
    if (base.protocol !== "https:") return null;
    return { origin: base.origin, pathPrefix: `${base.pathname.replace(/\/+$/, "")}/uploads/` };
  } catch {
    return null;
  }
}

// URL d'image acceptée en base : https, origine exactement égale à celle de R2,
// fichier sous /uploads/.
export function isAllowedImageUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1000) return false;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;

  const r2 = r2Target();
  return r2 !== null && url.origin === r2.origin && url.pathname.startsWith(r2.pathPrefix);
}
