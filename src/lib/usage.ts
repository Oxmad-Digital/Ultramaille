import { redis } from "@/lib/redis";
import { readStats } from "@/lib/stats/buffer";
import { aggregateViews } from "@/lib/stats/agg";

// Totaux anonymes relevés chaque nuit par l'ERP Oxmad Digital (route /api/oxmad/usage).
// Mois en UTC, comme les statistiques du site : le hash visiteur change à chaque jour UTC.

const EMAILS_KEY = (month: string) => `usage:emails:${month}`;
// Assez long pour qu'un rattrapage de l'ERP (?from=AAAA-MM) retrouve l'année écoulée.
const EMAILS_TTL_S = 400 * 24 * 60 * 60;

export function utcMonth(d = new Date()) {
  return d.toISOString().slice(0, 7);
}

// Appelé après chaque envoi accepté par Plunk. Aucun destinataire n'est stocké.
export async function recordEmailSent() {
  const key = EMAILS_KEY(utcMonth());
  await redis().pipeline().incr(key).expire(key, EMAILS_TTL_S).exec();
}

export async function monthEmails(month: string) {
  const raw = await redis().get<string>(EMAILS_KEY(month));
  const n = Number(raw ?? 0);
  return Number.isFinite(n) ? n : 0;
}

// Visiteurs uniques par jour, additionnés sur le mois : même définition que la page
// Statistiques de l'admin (instantané nocturne + vues encore dans le tampon Redis).
// Ne réveille pas la base tant que l'instantané existe.
export async function monthVisits(month: string) {
  const { rollup, pending } = await readStats();
  const inMonth = pending.filter((v) => v.day.startsWith(`${month}-`));
  const pendingVisitors = aggregateViews(inMonth, () => month).get(month)?.visitors ?? 0;
  return (rollup.months?.[month]?.visitors ?? 0) + pendingVisitors;
}
