import { Redis } from "@upstash/redis";

// Client Upstash (REST) créé au premier appel : l'import seul (build) ne doit pas exiger
// les variables. Accepte les noms posés par l'intégration Vercel (KV_*) ou par Upstash.
let client: Redis | null = null;

export function redis() {
  if (client) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    throw new Error("UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN manquants dans les variables d'environnement");
  }
  // Valeurs stockées en texte : on (dé)sérialise nous-mêmes, sans conversion implicite.
  client = new Redis({ url, token, automaticDeserialization: false });
  return client;
}
