import { addAgg, aggregateViews, emptyAgg, sortedEntries, sumAggs, type Agg } from "./agg";
import { readStats, utcDay } from "./buffer";

export type StatsPeriod = "today" | "month" | "year" | "all";
export type StatsBucket = "hour" | "day" | "month" | "year";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(n: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return utcDay(d);
}

function monthKey(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex, 1)).toISOString().slice(0, 7);
}

// Statistiques du tableau de bord : instantané nocturne (jours terminés, depuis Postgres)
// + vues encore dans le tampon Redis. Tout est lu dans Redis.
export async function getDashboardStats(period: StatsPeriod) {
  const now = new Date();
  const today = utcDay(now);
  const { rollup, pending } = await readStats();

  // Vues du tampon regroupées par jour (visiteurs distincts par jour, donc additifs).
  const pendingDays = aggregateViews(pending, (v) => v.day);

  let startDay: string;
  let bucket: StatsBucket;
  let keys: string[];
  let series: Map<string, Agg>;
  let total: Agg;

  switch (period) {
    case "today": {
      startDay = today;
      bucket = "hour";
      keys = Array.from({ length: now.getUTCHours() + 1 }, (_, h) => h.toString().padStart(2, "0"));
      const todays = pending.filter((v) => v.day === today);
      series = aggregateViews(todays, (v) => new Date(v.ts).toISOString().slice(11, 13));
      // L'instantané ne contient que des jours terminés : aujourd'hui vient du tampon.
      total = addAgg(emptyAgg(), pendingDays.get(today));
      break;
    }
    case "month": {
      startDay = daysAgo(29);
      bucket = "day";
      keys = Array.from({ length: 30 }, (_, i) => daysAgo(29 - i));
      series = new Map(keys.map((d) => [d, sumAggs([rollup.days[d], pendingDays.get(d)])]));
      total = sumAggs(series.values());
      break;
    }
    case "year":
    case "all": {
      bucket = "month";
      const months = new Map<string, Agg>();
      for (const [m, agg] of Object.entries(rollup.months)) months.set(m, addAgg(emptyAgg(), agg));
      for (const [day, agg] of pendingDays) {
        const m = day.slice(0, 7);
        months.set(m, addAgg(months.get(m) ?? emptyAgg(), agg));
      }

      // Année : les 12 derniers mois, mois en cours compris. Tout : depuis le premier mois.
      const firstMonth =
        period === "year"
          ? monthKey(now.getUTCFullYear(), now.getUTCMonth() - 11)
          : ([...months.keys()].filter((m) => (months.get(m)?.views ?? 0) > 0).sort()[0] ??
            today.slice(0, 7));
      startDay = `${firstMonth}-01`;
      const [fy, fm] = firstMonth.split("-").map(Number);
      const n = (now.getUTCFullYear() - fy) * 12 + (now.getUTCMonth() - (fm - 1)) + 1;
      keys = Array.from({ length: Math.max(1, n) }, (_, i) => monthKey(fy, fm - 1 + i));
      series = new Map(keys.map((m) => [m, months.get(m) ?? emptyAgg()]));
      total = sumAggs(series.values());
      break;
    }
  }

  const rangeDays = Math.max(1, Math.round((Date.parse(today) - Date.parse(startDay)) / DAY_MS) + 1);

  return {
    totalViews: total.views,
    totalVisitors: total.visitors,
    daily: keys.map((k) => {
      const a = series.get(k);
      return { day: k, views: a?.views ?? 0, visitors: a?.visitors ?? 0 };
    }),
    bucket,
    topPages: sortedEntries(total.paths, 10).map(([path, views]) => ({ path, views })),
    topReferrers: sortedEntries(total.referrers, 10).map(([referrer, views]) => ({ referrer, views })),
    directViews: total.direct,
    deviceTypes: sortedEntries(total.devices).map(([deviceType, views]) => ({ deviceType, views })),
    topCountries: sortedEntries(total.countries).map(([country, views]) => ({ country, views })),
    avgDurationMs: total.durN > 0 ? total.durSum / total.durN : null,
    rangeDays,
  };
}
