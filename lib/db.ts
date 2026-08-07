import { Pool, type PoolClient } from "pg";

let cachedPool: Pool | null = null;

function normalizeConnectionString(connectionString: string): string {
  const url = new URL(connectionString);

  if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    const sslmode = url.searchParams.get("sslmode");
    if (!sslmode || sslmode === "require" || sslmode === "prefer" || sslmode === "verify-ca") {
      url.searchParams.set("sslmode", "verify-full");
    }
  }

  return url.toString();
}

export function getDatabasePool(): Pool {
  if (cachedPool) return cachedPool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Missing DATABASE_URL env var for Neon/Postgres.");
  }

  cachedPool = new Pool({
    connectionString: normalizeConnectionString(connectionString),
    max: 5,
  });

  return cachedPool;
}

export async function withDatabaseClient<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = getDatabasePool();
  const client = await pool.connect();

  try {
    return await callback(client);
  } finally {
    client.release();
  }
}
