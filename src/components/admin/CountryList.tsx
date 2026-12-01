"use client";

import { useState } from "react";
import MagnitudeBarList from "./MagnitudeBarList";
import styles from "./CountryList.module.css";
import { countryLabel } from "@/lib/country-label";

const TOP = 10;

export default function CountryList({ countries }: { countries: { country: string; views: number }[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? countries : countries.slice(0, TOP);

  return (
    <div>
      <div className={showAll ? styles.scroll : undefined}>
        <MagnitudeBarList items={visible.map((c) => ({ label: countryLabel(c.country), value: c.views }))} />
      </div>
      {countries.length > TOP && (
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? "Réduire" : `Voir les ${countries.length} pays`}
          <span className={showAll ? styles.chevronUp : styles.chevron}>▾</span>
        </button>
      )}
    </div>
  );
}
