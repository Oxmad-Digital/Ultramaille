import { query, queryBatch, type Row } from "@/lib/db";
import { emptyAgg, topCounts, type Agg, type BufferedView, type Rollup } from "@/lib/stats/agg";
import { count, text } from "./rows";

// Les vues ne sont plus écrites en base à chaque visite : elles s'accumulent dans un
// tampon Redis (src/lib/stats/buffer.ts) et sont versées ici une fois par nuit.

// Insère les vues du tampon (idempotent : un flush rejoué ne crée pas de doublon) et
// pose les durées arrivées après le flush précédent sur des vues déjà en base.
const PERSIST_SQL = `
WITH v AS (
  SELECT * FROM jsonb_to_recordset($1::jsonb) AS x(
    id uuid, day text, path text, referrer text, device_type text, country text,
    visitor_hash text, duration double precision, created_at timestamptz
  )
), ins AS (
  INSERT INTO page_views (id, day, path, referrer, device_type, country, visitor_hash, duration, created_at)
  SELECT id, day, path, referrer, device_type, country, visitor_hash, duration, created_at FROM v
  ON CONFLICT (id) DO NOTHING
  RETURNING 1
), d AS (
  SELECT * FROM jsonb_to_recordset($2::jsonb) AS x(id uuid, duration double precision)
), upd AS (
  UPDATE page_views p SET duration = d.duration FROM d
  WHERE p.id = d.id AND p.duration IS NULL
  RETURNING 1
)
SELECT (SELECT count(*) FROM ins) AS inserted, (SELECT count(*) FROM upd) AS updated`;

// Agrégats par jour (jours complets uniquement), en une passe grâce aux GROUPING SETS.
// Les colonnes étant NOT NULL, un NULL signale la dimension non regroupée.
const ROLLUP_SQL = `
SELECT day, path, referrer, device_type, country,
  count(*) AS views,
  count(DISTINCT visitor_hash) AS visitors,
  coalesce(sum(duration) FILTER (WHERE duration > 0), 0) AS dur_sum,
  count(*) FILTER (WHERE duration > 0) AS dur_n
FROM page_views
WHERE day < $1
GROUP BY GROUPING SETS ((day), (day, path), (day, referrer), (day, device_type), (day, country))`;

// Durée de conservation des vues (recommandation CNIL pour la mesure d'audience) : les
// lignes plus anciennes sont effacées, et disparaissent donc aussi du tableau de bord.
const RETENTION_MONTHS = 25;
const PURGE_VIEWS_SQL = "DELETE FROM page_views WHERE day < $1";
// Compteurs anti-abus expirés (ils contiennent des IP et des emails).
const PURGE_RATE_LIMITS_SQL = "DELETE FROM rate_limits WHERE expires_at < now()";

function monthsBefore(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 10);
}

// Nombre de jours gardés au détail dans l'instantané (fenêtre « 90 jours » + marge).
const ROLLUP_DAYS = 95;
// À incrémenter quand le format de l'instantané change : l'ancien est alors recalculé.
export const ROLLUP_VERSION = 2;
const MAX_REFERRERS = 200;

function daysBefore(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

function buildRollup(rows: Row[], today: string): Rollup {
  const byDay = new Map<string, Agg>();
  const get = (day: string) => {
    let a = byDay.get(day);
    if (!a) byDay.set(day, (a = emptyAgg()));
    return a;
  };

  for (const r of rows) {
    const a = get(text(r.day));
    const views = count(r.views);
    if (r.path != null) a.paths[text(r.path)] = views;
    else if (r.referrer != null) {
      if (r.referrer === "") a.direct = views;
      else a.referrers[text(r.referrer)] = views;
    } else if (r.device_type != null) a.devices[text(r.device_type)] = views;
    else if (r.country != null) {
      if (r.country !== "") a.countries[text(r.country)] = views;
    } else {
      a.views = views;
      a.visitors = count(r.visitors);
      a.durSum = Number(r.dur_sum ?? 0);
      a.durN = count(r.dur_n);
    }
  }

  const firstKept = daysBefore(today, ROLLUP_DAYS);
  const days: Record<string, Agg> = {};
  const series: Record<string, [number, number]> = {};
  const months: Record<string, Agg> = {};
  for (const [day, agg] of byDay) {
    if (day >= firstKept) days[day] = agg;
    series[day] = [agg.views, agg.visitors];
    const m = (months[day.slice(0, 7)] ??= emptyAgg());
    m.views += agg.views;
    m.visitors += agg.visitors;
    m.direct += agg.direct;
    m.durSum += agg.durSum;
    m.durN += agg.durN;
    for (const [field, from] of [
      ["paths", agg.paths],
      ["referrers", agg.referrers],
      ["devices", agg.devices],
      ["countries", agg.countries],
    ] as const) {
      for (const [k, v] of Object.entries(from)) m[field][k] = (m[field][k] ?? 0) + v;
    }
  }
  for (const m of Object.values(months)) m.referrers = topCounts(m.referrers, MAX_REFERRERS);

  return { generatedFor: today, version: ROLLUP_VERSION, days, series, months };
}

export const pageViews = {
  // Verse le tampon, purge les données échues puis recalcule l'instantané : une seule
  // requête HTTP vers Neon, donc un seul réveil de la base par nuit.
  async persistAndRollup(
    views: BufferedView[],
    lateDurations: { id: string; duration: number }[],
    today: string
  ) {
    const rows = views.map((v) => ({
      id: v.id,
      day: v.day,
      path: v.path,
      referrer: v.referrer,
      device_type: v.deviceType,
      country: v.country,
      visitor_hash: v.visitorHash,
      duration: v.duration ?? null,
      created_at: new Date(v.ts).toISOString(),
    }));

    const [[result], , , rollupRows] = await queryBatch([
      { text: PERSIST_SQL, params: [JSON.stringify(rows), JSON.stringify(lateDurations)] },
      { text: PURGE_VIEWS_SQL, params: [monthsBefore(today, RETENTION_MONTHS)] },
      { text: PURGE_RATE_LIMITS_SQL },
      { text: ROLLUP_SQL, params: [today] },
    ]);

    return {
      inserted: count(result?.inserted),
      updated: count(result?.updated),
      rollup: buildRollup(rollupRows, today),
    };
  },

  // Instantané seul (premier affichage avant toute exécution du flush nocturne).
  async rollup(today: string) {
    return buildRollup(await query(ROLLUP_SQL, [today]), today);
  },
};
