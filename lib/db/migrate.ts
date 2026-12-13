import { config } from "dotenv";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Load production env first, then let .env.local override
config({ path: ".env.production" });
config({ path: ".env.local", override: true });

const runMigrate = async () => {
  if (!process.env.POSTGRES_URL) {
    if (process.env.CHAT_EXPECTED_DATABASE) {
      throw new Error("POSTGRES_URL is required for the production migration.");
    }
    console.log("⏭️  POSTGRES_URL not defined, skipping migrations");
    process.exit(0);
  }

  const connection = postgres(process.env.POSTGRES_URL, { max: 1 });
  const db = drizzle(connection);

  const expected = process.env.CHAT_EXPECTED_DATABASE;
  const migrationsFolder = "./lib/db/migrations";
  if (expected) {
    const [identity] = await connection`SELECT current_database() AS name,
      to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS journal_exists`;
    if (identity.name !== expected || !identity.journal_exists) {
      throw new Error("CHAT database identity or existing Drizzle migration history could not be verified.");
    }

    // Production's prior release through 0032 must already be installed.
    // Replaying legacy shared-auth migrations against a Prisma baseline is unsafe.
    const baseline = readMigrationFiles({ migrationsFolder })[32];
    const [applied] = await connection`SELECT hash FROM drizzle.__drizzle_migrations
      WHERE created_at = ${baseline.folderMillis}`;
    if (applied?.hash !== baseline.hash) {
      throw new Error("CHAT migration baseline 0032 does not match the deployed journal.");
    }
  }

  console.log("⏳ Running migrations...");

  const start = Date.now();
  await migrate(db, { migrationsFolder });
  const end = Date.now();

  console.log("✅ Migrations completed in", end - start, "ms");
  process.exit(0);
};

runMigrate().catch((err) => {
  console.error("❌ Migration failed");
  console.error(err);
  process.exit(1);
});
