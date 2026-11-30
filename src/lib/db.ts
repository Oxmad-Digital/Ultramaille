import { neon, Pool, type NeonQueryFunction, type PoolClient } from "@neondatabase/serverless";

export type Row = Record<string, unknown>;

function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL manquant dans les variables d'environnement");
  }
  return url;
}

// Client HTTP créé à la première requête : l'import seul (build) ne doit pas exiger DATABASE_URL.
let httpClient: NeonQueryFunction<false, false> | null = null;

// Requête simple (une instruction) via HTTP : pas de connexion à maintenir.
export async function query<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  httpClient ??= neon(databaseUrl());
  return (await httpClient.query(text, params)) as T[];
}

// Plusieurs instructions atomiques via Pool (WebSocket). Le pool est fermé à la fin :
// en serverless, une connexion WebSocket ne doit pas survivre à la requête.
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: databaseUrl() });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

// Plusieurs requêtes envoyées en UNE seule requête HTTP, exécutées dans une même
// transaction : chaque requête voit les écritures des précédentes.
export async function queryBatch(queries: { text: string; params?: unknown[] }[]): Promise<Row[][]> {
  httpClient ??= neon(databaseUrl());
  const sql = httpClient;
  return (await sql.transaction(queries.map((q) => sql.query(q.text, q.params ?? [])))) as Row[][];
}
