import { requirePageSession } from "@/lib/requireAdmin";
import { getDashboardStats } from "@/lib/stats/dashboard";
import AdminShell from "@/components/admin/AdminShell";
import StatsView, { type StatsPeriod } from "@/components/admin/StatsView";

export const dynamic = "force-dynamic";

const PERIODS: StatsPeriod[] = ["today", "month", "quarter", "semester", "year", "all"];
const DEFAULT_PERIOD: StatsPeriod = "year";

export default async function AdminStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageSession();
  const raw = (await searchParams).periode;
  const period = PERIODS.find((p) => p === raw) ?? DEFAULT_PERIOD;
  const stats = await getDashboardStats(period);

  return (
    <AdminShell crumb="Statistiques" showNewButton={false}>
      <StatsView {...stats} period={period} />
    </AdminShell>
  );
}
