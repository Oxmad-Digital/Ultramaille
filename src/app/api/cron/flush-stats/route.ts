import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import crypto from "crypto";
import { flushStats } from "@/lib/stats/buffer";

// Appelée chaque nuit par Vercel Schedules (voir vercel.json) : verse le tampon Redis
// des pages vues dans Postgres en un seul aller-retour.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const result = await flushStats();
  console.log("[flush-stats]", JSON.stringify(result));
  return NextResponse.json(result);
}
