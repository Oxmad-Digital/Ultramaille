"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/language-context";
import styles from "@/app/contact/page.module.css";

const MAP_SRC =
  "https://www.openstreetmap.org/export/embed.html?bbox=47.54%2C-18.93%2C47.60%2C-18.88&layer=mapnik&marker=-18.9037%2C47.5687";

// Carte chargée au clic seulement : avant, aucune requête (donc aucune IP) ne part vers
// les serveurs d'OpenStreetMap.
export default function MapEmbed() {
  const { t } = useLanguage();
  const [loaded, setLoaded] = useState(false);

  if (loaded) {
    return <iframe title={t("Carte Ultramaille — Antananarivo", "Ultramaille map — Antananarivo")} src={MAP_SRC} className={styles.mapIframe} />;
  }

  return (
    <div className={styles.mapPlaceholder}>
      <button type="button" className={styles.mapLoadButton} onClick={() => setLoaded(true)}>
        {t("Afficher la carte interactive", "Show the interactive map")}
        <span className={styles.mapLoadHint}>
          {t("Chargée depuis OpenStreetMap", "Loaded from OpenStreetMap")}
        </span>
      </button>
    </div>
  );
}
