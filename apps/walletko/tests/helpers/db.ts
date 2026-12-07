import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "src/server/infrastructure/db/schema";
import { URL_FILE } from "../setup/integration-db";

export type TestDb = ReturnType<typeof drizzle<typeof schema>>;

export const MIGRATIONS_FOLDER = path.join(
  process.cwd(),
  "src/server/infrastructure/db/migrations",
);

const migrationsUpTo = (tag: string) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "walletko-migrations-"));
  const journal = JSON.parse(
    fs.readFileSync(
      path.join(MIGRATIONS_FOLDER, "meta/_journal.json"),
      "utf-8",
    ),
  ) as { entries: { tag: string }[] };
  const last = journal.entries.findIndex((entry) => entry.tag === tag);
  if (last === -1) throw new Error(`Unknown migration ${tag}`);
  const entries = journal.entries.slice(0, last + 1);
  fs.mkdirSync(path.join(folder, "meta"));
  fs.writeFileSync(
    path.join(folder, "meta/_journal.json"),
    JSON.stringify({ ...journal, entries }),
  );
  for (const entry of entries) {
    fs.copyFileSync(
      path.join(MIGRATIONS_FOLDER, `${entry.tag}.sql`),
      path.join(folder, `${entry.tag}.sql`),
    );
  }
  return folder;
};

export async function createTestDb(
  name: string,
  { upTo }: { upTo?: string } = {},
): Promise<{ db: TestDb; cleanup: () => Promise<void> }> {
  const baseUrl = fs.readFileSync(URL_FILE, "utf-8").trim();

  const adminPool = new Pool({ connectionString: baseUrl });
  try {
    await adminPool.query(`CREATE DATABASE "${name}"`);
  } finally {
    await adminPool.end();
  }

  const testUrl = baseUrl.replace(/\/[^/?]+(\?.*)?$/, `/${name}$1`);
  const testPool = new Pool({ connectionString: testUrl });
  const db = drizzle(testPool, { schema });

  try {
    await migrate(db, {
      migrationsFolder: upTo ? migrationsUpTo(upTo) : MIGRATIONS_FOLDER,
    });
  } catch (error) {
    await testPool.end();
    throw error;
  }

  const cleanup = async () => {
    await testPool.end();
    const dropPool = new Pool({ connectionString: baseUrl });
    await dropPool.query(`DROP DATABASE "${name}"`);
    await dropPool.end();
  };

  return { db, cleanup };
}
