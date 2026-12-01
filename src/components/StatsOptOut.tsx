"use client";

import { useSyncExternalStore } from "react";
import { useLanguage } from "@/lib/language-context";
import { hasGlobalPrivacyControl, isStatsOptedOut, setStatsOptOut } from "@/lib/statsOptOut";
import styles from "./StatsOptOut.module.css";

type State = "gpc" | "out" | "in";

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function notify() {
  for (const l of listeners) l();
}
function readState(): State {
  if (hasGlobalPrivacyControl()) return "gpc";
  return isStatsOptedOut() ? "out" : "in";
}

// Bouton d'opposition à la mesure d'audience (page Confidentialité).
export default function StatsOptOut() {
  const { t } = useLanguage();
  // "unknown" au rendu serveur, puis l'état lu dans le navigateur.
  const state = useSyncExternalStore(subscribe, readState, () => "unknown" as const);

  if (state === "unknown") return null;

  if (state === "gpc") {
    return (
      <p className={styles.status} role="status">
        {t(
          "Votre navigateur envoie le signal Global Privacy Control : vos visites ne sont pas comptabilisées.",
          "Your browser sends the Global Privacy Control signal: your visits are not counted.",
        )}
      </p>
    );
  }

  const optedOut = state === "out";
  const toggle = () => {
    setStatsOptOut(!optedOut);
    notify();
  };

  return (
    <div className={styles.box}>
      <p className={styles.status} role="status">
        {optedOut
          ? t("Vos visites ne sont pas comptabilisées sur ce navigateur.", "Your visits are not counted on this browser.")
          : t("Vos visites sont actuellement comptabilisées.", "Your visits are currently counted.")}
      </p>
      <button type="button" className={styles.button} onClick={toggle}>
        {optedOut
          ? t("Réactiver la mesure d'audience", "Re-enable audience measurement")
          : t("Ne plus comptabiliser mes visites", "Stop counting my visits")}
      </button>
    </div>
  );
}
