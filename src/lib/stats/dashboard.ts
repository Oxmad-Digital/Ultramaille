import {
  addAgg,
  aggregateViews,
  emptyAgg,
  sortedEntries,
  sumAggs,
  type Agg,
} from "./agg";
import { readStats, utcDay } from "./buffer";

export type StatsPeriod =
  "today" | "month" | "quarter" | "semester" | "year" | "all";
export type StatsBucket = "hour" | "day";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(n: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return utcDay(d);
}

// Tous les jours (UTC) de `from` à `to` inclus.
function dayRange(from: string, to: string) {
  const out: string[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += DAY_MS)
    out.push(utcDay(new Date(t)));
  return out;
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
  let total: Agg;
  let points: { day: string; views: number; visitors: number }[];

  if (period === "today") {
    startDay = today;
    const todays = pending.filter((v) => v.day === today);
    const byHour = aggregateViews(todays, (v) =>
      new Date(v.ts).toISOString().slice(11, 13),
    );
    points = Array.from({ length: now.getUTCHours() + 1 }, (_, h) => {
      const a = byHour.get(h.toString().padStart(2, "0"));
      return {
        day: h.toString().padStart(2, "0"),
        views: a?.views ?? 0,
        visitors: a?.visitors ?? 0,
      };
    });
    // L'instantané ne contient que des jours terminés : aujourd'hui vient du tampon.
    total = addAgg(emptyAgg(), pendingDays.get(today));
  } else {
    if (period === "month" || period === "quarter") {
      startDay = daysAgo(period === "month" ? 29 : 89);
      // Fenêtre courte : agrégats complets au jour près (pages, provenance…).
      total = sumAggs(
        dayRange(startDay, today).flatMap((d) => [
          rollup.days[d],
          pendingDays.get(d),
        ]),
      );
    } else {
      const months = new Map<string, Agg>();
      for (const [m, agg] of Object.entries(rollup.months))
        months.set(m, addAgg(emptyAgg(), agg));
      for (const [day, agg] of pendingDays) {
        const m = day.slice(0, 7);
        months.set(m, addAgg(months.get(m) ?? emptyAgg(), agg));
      }
      // 6 / 12 derniers mois, mois en cours compris. Tout : depuis le premier jour de visite.
      if (period === "all") {
        const visited = [
          ...Object.keys(rollup.series ?? {}).filter(
            (d) => rollup.series[d][0] > 0,
          ),
          ...pendingDays.keys(),
        ].sort();
        startDay = visited[0] ?? today;
      } else {
        startDay = `${monthKey(now.getUTCFullYear(), now.getUTCMonth() - (period === "semester" ? 5 : 11))}-01`;
      }
      const firstMonth = startDay.slice(0, 7);
      total = sumAggs(
        [...months].filter(([m]) => m >= firstMonth).map(([, a]) => a),
      );
    }

    // Série quotidienne (vues, visiteurs) : regroupée par semaine / mois côté client.
    points = dayRange(startDay, today).map((d) => {
      const [views, visitors] = rollup.series?.[d] ?? [0, 0];
      const p = pendingDays.get(d);
      return {
        day: d,
        views: views + (p?.views ?? 0),
        visitors: visitors + (p?.visitors ?? 0),
      };
    });
  }

  const rangeDays = Math.max(
    1,
    Math.round((Date.parse(today) - Date.parse(startDay)) / DAY_MS) + 1,
  );

  return {
    totalViews: total.views,
    totalVisitors: total.visitors,
    daily: points,
    bucket: (period === "today" ? "hour" : "day") as StatsBucket,
    topPages: sortedEntries(total.paths, 10).map(([path, views]) => ({
      path,
      views,
    })),
    topReferrers: sortedEntries(total.referrers, 10).map(
      ([referrer, views]) => ({ referrer, views }),
    ),
    directViews: total.direct,
    deviceTypes: sortedEntries(total.devices).map(([deviceType, views]) => ({
      deviceType,
      views,
    })),
    topCountries: sortedEntries(total.countries).map(([country, views]) => ({
      country,
      views,
    })),
    avgDurationMs: total.durN > 0 ? total.durSum / total.durN : null,
    rangeDays,
  };
}
