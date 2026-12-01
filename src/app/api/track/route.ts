import { NextResponse, userAgent } from "next/server";
import type { NextRequest } from "next/server";
import crypto from "crypto";
import { bufferView, dailySalt, utcDay } from "@/lib/stats/buffer";
import { memoryRateLimit, tooManyRequests } from "@/lib/rateLimit";
import { isTrackablePath } from "@/lib/site";
import { signViewId } from "@/lib/trackingToken";

export async function POST(request: NextRequest) {
  const { isBot, device } = userAgent(request);
  if (isBot) {
    return NextResponse.json({ ok: true });
  }

  let body: { path?: unknown; referrer?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  const path = typeof body.path === "string" ? body.path.slice(0, 300) : "";
  if (!path.startsWith("/")) {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }
  // Chemins inconnus (admin, 404, valeurs forgées) : ignorés sans erreur.
  if (!isTrackablePath(path)) {
    return NextResponse.json({ ok: true });
  }

  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
    }
  }

  let referrer = "";
  if (typeof body.referrer === "string" && body.referrer) {
    try {
      const refUrl = new URL(body.referrer);
      if (refUrl.host !== host) referrer = refUrl.host;
    } catch {
      referrer = "";
    }
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  if (!memoryRateLimit("track", ip, { limit: 120, windowMs: 60 * 1000 })) {
    return tooManyRequests();
  }

  const now = new Date();
  const day = utcDay(now);
  // L'IP ne sert qu'à ce calcul et n'est jamais stockée.
  const salt = await dailySalt(day);
  const visitorHash = crypto
    .createHash("sha256")
    .update(`${ip}|${request.headers.get("user-agent") ?? ""}|${day}|${salt}`)
    .digest("hex")
    .slice(0, 32);

  const country = request.headers.get("x-vercel-ip-country") ?? "";

  // Tampon Redis : la base n'est pas réveillée à chaque visite (flush nocturne).
  const id = crypto.randomUUID();
  await bufferView({
    id,
    ts: now.getTime(),
    day,
    path,
    referrer,
    deviceType: device.type ?? "desktop",
    country,
    visitorHash,
  });

  return NextResponse.json({ ok: true, id, token: signViewId(id) });
}
