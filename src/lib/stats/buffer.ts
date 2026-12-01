import crypto from "crypto";
import { redis } from "@/lib/redis";
import { pageViews, ROLLUP_VERSION } from "@/lib/repositories/pageViews";
import type { BufferedView, Rollup } from "./agg";

// Tampon des pages vues dans Redis (Upstash) : le suivi n'écrit jamais en base, ce qui
// laisse Neon s'endormir. Une tâche planifiée nocturne (/api/cron/flush-stats) verse le
// tampon dans Postgres et recalcule l'instantané lu par le tableau de bord.
//
// Clés :
//   stats:buf        hash id -> vue (JSON)     vues en attente
//   stats:dur        hash id -> durée (ms)     écrite une seule fois (HSETNX)
//   stats:flush*     copies figées pendant un flush ; restent en place s'il échoue
//   stats:rollup     instantané (JSON) calculé depuis Postgres
const BUF = "stats:buf";
const DUR = "stats:dur";
const FLUSH_BUF = "stats:flush:buf";
const FLUSH_DUR = "stats:flush:dur";
const ROLLUP = "stats:rollup";
const LOCK = "stats:flush:lock";

export function utcDay(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

// Sel du jour pour l'identifiant de visiteur : aléatoire, partagé entre instances, et
// détruit par Redis deux jours plus tard. Une fois la journée passée, plus personne (pas
// même avec les secrets du site) ne peut relier un identifiant à une IP.
const SALT_TTL_S = 2 * 24 * 60 * 60;
let saltCache: { day: string; salt: string } | null = null;

export async function dailySalt(day: string) {
  if (saltCache?.day === day) return saltCache.salt;
  const key = `stats:salt:${day}`;
  const [, salt] = await redis()
    .pipeline()
    .set(key, crypto.randomBytes(32).toString("hex"), { nx: true, ex: SALT_TTL_S })
    .get(key)
    .exec<[unknown, string | null]>();
  if (!salt) throw new Error("Sel du jour introuvable dans Redis");
  saltCache = { day, salt };
  return salt;
}

export async function bufferView(view: Omit<BufferedView, "duration">) {
  await redis().hset(BUF, { [view.id]: JSON.stringify(view) });
}

// Écrite une seule fois : un jeton rejoué ne peut pas réécrire la durée.
export async function bufferDuration(id: string, duration: number) {
  await redis().hsetnx(DUR, id, String(duration));
}

type RawHash = string[] | Record<string, string> | null;

// Sans désérialisation automatique, HGETALL renvoie la liste brute [champ, valeur, …].
function entries(hash: RawHash): [string, string][] {
  if (!hash) return [];
  if (!Array.isArray(hash)) return Object.entries(hash);
  const out: [string, string][] = [];
  for (let i = 0; i + 1 < hash.length; i += 2) out.push([hash[i], hash[i + 1]]);
  return out;
}

function parseViews(hash: RawHash): Map<string, BufferedView> {
  const out = new Map<string, BufferedView>();
  for (const [id, raw] of entries(hash)) {
    try {
      out.set(id, JSON.parse(raw) as BufferedView);
    } catch {
      // Entrée corrompue : ignorée.
    }
  }
  return out;
}

function parseDurations(hash: RawHash) {
  const out = new Map<string, number>();
  for (const [id, raw] of entries(hash)) {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) out.set(id, n);
  }
  return out;
}

function parseRollup(raw: string | null): Rollup | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Rollup;
  } catch {
    return null;
  }
}

// Remplace l'instantané seulement s'il n'a pas changé depuis sa lecture : un flush
// nocturne terminé entre-temps (instantané plus récent, tampon vidé) n'est pas écrasé.
const REPLACE_ROLLUP_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[2])
end
return 1`;

// Lecture pour le tableau de bord : instantané + toutes les vues pas encore reflétées
// dedans (tampon courant et éventuel flush resté en suspens). Aucun accès à la base,
// sauf la toute première fois, tant qu'aucun instantané n'existe.
export async function readStats(): Promise<{ rollup: Rollup; pending: BufferedView[] }> {
  const [rawRollup, buf, dur, fbuf, fdur] = await redis()
    .pipeline()
    .get(ROLLUP)
    .hgetall(BUF)
    .hgetall(DUR)
    .hgetall(FLUSH_BUF)
    .hgetall(FLUSH_DUR)
    .exec<[string | null, RawHash, RawHash, RawHash, RawHash]>();

  let rollup = parseRollup(rawRollup);
  if (!rollup) {
    rollup = await pageViews.rollup(utcDay());
    // NX : ne pas écraser un instantané posé entre-temps par le flush nocturne.
    await redis().set(ROLLUP, JSON.stringify(rollup), { nx: true });
  } else if (rollup.version !== ROLLUP_VERSION) {
    // Instantané d'un format plus ancien : recalculé une fois.
    // Même date de génération pour rester cohérent avec le tampon en attente.
    rollup = await pageViews.rollup(rollup.generatedFor);
    await redis().eval(REPLACE_ROLLUP_SCRIPT, [ROLLUP], [rawRollup!, JSON.stringify(rollup)]);
  }

  const views = new Map([...parseViews(fbuf), ...parseViews(buf)]);
  const durations = new Map([...parseDurations(dur), ...parseDurations(fdur)]);
  const pending = [...views.values()].map((v) => {
    const duration = durations.get(v.id);
    return duration === undefined ? v : { ...v, duration };
  });
  return { rollup, pending };
}

// Fige le tampon courant dans stats:flush:* (atomique). Si un flush précédent a échoué,
// ses données sont toujours là : on y fusionne le nouveau tampon au lieu de l'écraser.
const FREEZE_SCRIPT = `
local function move(src, dst)
  if redis.call('EXISTS', src) == 0 then return end
  if redis.call('EXISTS', dst) == 0 then
    redis.call('RENAME', src, dst)
    return
  end
  local kv = redis.call('HGETALL', src)
  for i = 1, #kv, 2 do redis.call('HSETNX', dst, kv[i], kv[i + 1]) end
  redis.call('DEL', src)
end
move(KEYS[1], KEYS[3])
move(KEYS[2], KEYS[4])
return 1`;

export type FlushResult =
  | { status: "locked" }
  | { status: "noop"; kept: number }
  | { status: "flushed"; inserted: number; updated: number; kept: number };

// Exécuté une fois par nuit. Seuls les jours terminés partent en base : les vues du jour
// restent dans le tampon (visiteurs uniques du jour exacts, base non sollicitée).
export async function flushStats(): Promise<FlushResult> {
  const r = redis();
  // Les exécutions planifiées peuvent être livrées deux fois ou se chevaucher.
  if (!(await r.set(LOCK, "1", { nx: true, ex: 600 }))) return { status: "locked" };

  try {
    await r.eval(FREEZE_SCRIPT, [BUF, DUR, FLUSH_BUF, FLUSH_DUR], []);

    const [fbuf, fdur, hasRollup] = await r
      .pipeline()
      .hgetall(FLUSH_BUF)
      .hgetall(FLUSH_DUR)
      .exists(ROLLUP)
      .exec<[RawHash, RawHash, number]>();

    const views = parseViews(fbuf);
    const durations = parseDurations(fdur);
    const today = utcDay();

    const persist: BufferedView[] = [];
    const keep: BufferedView[] = [];
    for (const v of views.values()) {
      const duration = durations.get(v.id);
      durations.delete(v.id);
      const withDuration = duration === undefined ? v : { ...v, duration };
      (v.day < today ? persist : keep).push(withDuration);
    }
    // Durées restantes : vues déjà versées en base lors d'un flush précédent.
    const lateDurations = [...durations].map(([id, duration]) => ({ id, duration }));

    // Rien à verser et instantané présent : la base n'est pas réveillée.
    const needsDb = persist.length > 0 || lateDurations.length > 0 || !hasRollup;
    const result = needsDb
      ? await pageViews.persistAndRollup(persist, lateDurations, today)
      : null;

    // Instantané, remise en tampon des vues du jour et nettoyage : atomique, pour que le
    // tableau de bord ne compte jamais une vue deux fois (base + tampon).
    const tx = r.multi();
    if (result) tx.set(ROLLUP, JSON.stringify(result.rollup));
    for (const v of keep) {
      const { duration, ...view } = v;
      tx.hsetnx(BUF, v.id, JSON.stringify(view));
      if (duration !== undefined) tx.hsetnx(DUR, v.id, String(duration));
    }
    tx.del(FLUSH_BUF, FLUSH_DUR);
    await tx.exec();

    return result
      ? { status: "flushed", inserted: result.inserted, updated: result.updated, kept: keep.length }
      : { status: "noop", kept: keep.length };
  } finally {
    await r.del(LOCK);
  }
}
