import { requirePageSession } from "@/lib/requireAdmin";
import { pageViews, type StatsBucket } from "@/lib/repositories/pageViews";
import AdminShell from "@/components/admin/AdminShell";
import StatsView, { type StatsPeriod } from "@/components/admin/StatsView";

export const dynamic = "force-dynamic";

const PERIODS: StatsPeriod[] = ["today", "month", "year", "all"];
const DEFAULT_PERIOD: StatsPeriod = "year";

const DAY_MS = 24 * 60 * 60 * 1000;

function isoDay(d: Date) {
  return d.toISOString().slice(0, 10);
}

function daysAgo(n: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return isoDay(d);
}

function monthKey(year: number, monthIndex: number) {
  const d = new Date(Date.UTC(year, monthIndex, 1));
  return d.toISOString().slice(0, 7);
}

type Point = { day: string; views: number; visitors: number };

function fill(keys: string[], rows: Point[]): Point[] {
  const byKey = new Map(rows.map((r) => [r.day, r]));
  return keys.map((day) => byKey.get(day) ?? { day, views: 0, visitors: 0 });
}

async function getStats(period: StatsPeriod) {
  const now = new Date();
  const today = isoDay(now);

  let startDay: string;
  let bucket: StatsBucket;
  switch (period) {
    case "today":
      startDay = today;
      bucket = "hour";
      break;
    case "month":
      startDay = daysAgo(29);
      bucket = "day";
      break;
    case "year":
      // Les 12 derniers mois, mois en cours compris.
      startDay = `${monthKey(now.getUTCFullYear(), now.getUTCMonth() - 11)}-01`;
      bucket = "month";
      break;
    case "all":
      startDay = "0000-00-00";
      bucket = "month";
      break;
  }

  const stats = await pageViews.stats(startDay, bucket);

  let keys: string[];
  let firstDay = startDay;
  if (bucket === "hour") {
    keys = Array.from({ length: now.getUTCHours() + 1 }, (_, h) => h.toString().padStart(2, "0"));
  } else if (bucket === "day") {
    keys = Array.from({ length: 30 }, (_, i) => daysAgo(29 - i));
  } else {
    // Mois : de startDay (ou du premier mois avec des données) au mois en cours.
    const firstMonth =
      period === "all" ? (stats.daily[0]?.day ?? today.slice(0, 7)) : startDay.slice(0, 7);
    if (period === "all") firstDay = `${firstMonth}-01`;
    const [fy, fm] = firstMonth.split("-").map(Number);
    const count = (now.getUTCFullYear() - fy) * 12 + (now.getUTCMonth() - (fm - 1)) + 1;
    keys = Array.from({ length: Math.max(1, count) }, (_, i) => monthKey(fy, fm - 1 + i));
  }

  const rangeDays = Math.max(
    1,
    Math.round((Date.parse(today) - Date.parse(firstDay)) / DAY_MS) + 1
  );

  return {
    totalViews: stats.totalViews,
    totalVisitors: stats.totalVisitors,
    daily: fill(keys, stats.daily),
    bucket,
    topPages: stats.topPages,
    topReferrers: stats.topReferrers,
    directViews: stats.directViews,
    deviceTypes: stats.deviceTypes,
    topCountries: stats.topCountries,
    avgDurationMs: stats.avgDuration,
    rangeDays,
  };
}

export default async function AdminStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageSession();
  const raw = (await searchParams).periode;
  const period = PERIODS.find((p) => p === raw) ?? DEFAULT_PERIOD;
  const stats = await getStats(period);

  return (
    <AdminShell crumb="Statistiques" showNewButton={false}>
      <StatsView {...stats} period={period} />
    </AdminShell>
  );
}
