// Opposition à la mesure d'audience. Le choix est gardé dans le navigateur (stockage
// strictement nécessaire pour respecter la demande du visiteur) ; le signal Global
// Privacy Control du navigateur vaut aussi opposition.
const KEY = "ultramaille-stats-optout";

export function hasGlobalPrivacyControl() {
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

export function isStatsOptedOut() {
  if (hasGlobalPrivacyControl()) return true;
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setStatsOptOut(optOut: boolean) {
  try {
    if (optOut) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Stockage indisponible (navigation privée stricte) : rien à faire.
  }
}
