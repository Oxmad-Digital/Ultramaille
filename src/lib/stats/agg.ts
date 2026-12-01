// Agrégat additif de pages vues. Le hash visiteur inclut le jour : un même visiteur
// n'a jamais le même hash deux jours de suite, donc les visiteurs d'une période sont
// la somme des visiteurs de ses jours. Tous les champs s'additionnent.

export type Counts = Record<string, number>;

export type Agg = {
  views: number;
  visitors: number;
  direct: number; // vues sans référent
  durSum: number; // ms, vues avec une durée > 0
  durN: number;
  paths: Counts;
  referrers: Counts;
  devices: Counts;
  countries: Counts;
};

// Vue en attente dans le tampon Redis (pas encore en base).
export type BufferedView = {
  id: string;
  ts: number; // ms epoch
  day: string; // 'YYYY-MM-DD' (UTC)
  path: string;
  referrer: string;
  deviceType: string;
  country: string;
  visitorHash: string;
  duration?: number;
};

// Instantané calculé chaque nuit depuis Postgres, stocké dans Redis : le tableau de bord
// le lit sans réveiller la base. Ne contient que des jours complets (< generatedFor).
export type Rollup = {
  generatedFor: string; // jour (UTC) de génération ; les données s'arrêtent la veille
  version?: number; // format de l'instantané (absent : ancien format, recalculé à la lecture)
  days: Record<string, Agg>; // derniers jours seulement (fenêtres « 30 / 90 jours »)
  series: Record<string, [number, number]>; // jour -> [vues, visiteurs], tout l'historique
  months: Record<string, Agg>; // 'YYYY-MM' -> agrégat, tout l'historique
};

export function emptyAgg(): Agg {
  return {
    views: 0,
    visitors: 0,
    direct: 0,
    durSum: 0,
    durN: 0,
    paths: {},
    referrers: {},
    devices: {},
    countries: {},
  };
}

function addCounts(into: Counts, from: Counts) {
  for (const [k, v] of Object.entries(from)) into[k] = (into[k] ?? 0) + v;
}

export function addAgg(into: Agg, from: Agg | undefined) {
  if (!from) return into;
  into.views += from.views;
  into.visitors += from.visitors;
  into.direct += from.direct;
  into.durSum += from.durSum;
  into.durN += from.durN;
  addCounts(into.paths, from.paths);
  addCounts(into.referrers, from.referrers);
  addCounts(into.devices, from.devices);
  addCounts(into.countries, from.countries);
  return into;
}

export function sumAggs(aggs: Iterable<Agg | undefined>) {
  const total = emptyAgg();
  for (const a of aggs) addAgg(total, a);
  return total;
}

function bump(c: Counts, key: string) {
  c[key] = (c[key] ?? 0) + 1;
}

// Regroupe des vues brutes par clé (jour, heure…), visiteurs distincts par groupe.
export function aggregateViews(views: BufferedView[], keyOf: (v: BufferedView) => string) {
  const groups = new Map<string, { agg: Agg; visitors: Set<string> }>();
  for (const v of views) {
    const key = keyOf(v);
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { agg: emptyAgg(), visitors: new Set() }));
    const a = g.agg;
    a.views += 1;
    g.visitors.add(v.visitorHash);
    if (v.referrer) bump(a.referrers, v.referrer);
    else a.direct += 1;
    if (v.duration && v.duration > 0) {
      a.durSum += v.duration;
      a.durN += 1;
    }
    bump(a.paths, v.path);
    bump(a.devices, v.deviceType);
    if (v.country) bump(a.countries, v.country);
  }
  const out = new Map<string, Agg>();
  for (const [key, g] of groups) {
    g.agg.visitors = g.visitors.size;
    out.set(key, g.agg);
  }
  return out;
}

// Garde les n plus grandes entrées (borne la taille des référents stockés dans Redis).
export function topCounts(c: Counts, n: number): Counts {
  return Object.fromEntries(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n));
}

export function sortedEntries(c: Counts, limit?: number) {
  const sorted = Object.entries(c).sort((a, b) => b[1] - a[1]);
  return limit === undefined ? sorted : sorted.slice(0, limit);
}
