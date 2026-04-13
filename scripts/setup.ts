/**
 * One-shot setup script:
 *   1. Connect to MongoDB
 *   2. Create collections (time-series + schema validators)
 *   3. Create indexes (compound, text, partial)
 *   4. Seed data (developers, repositories, activities + embeddings)
 *
 * Safe to re-run; collections and indexes are idempotent.
 */
import "dotenv/config";
import { connect, disconnect } from "../src/db";
import { createCollections } from "../src/setup/collections";
import { createIndexes } from "../src/setup/indexes";
import { seed } from "../src/setup/seed";

async function main() {
  console.log("DevPulse Setup");

  const db = await connect();
  console.log("Connected to MongoDB\n");

  console.log("Creating collections...");
  await createCollections(db);

  console.log("\nCreating indexes...");
  await createIndexes(db);

  console.log("\nSeeding data...");
  await seed(db);

  console.log("Setup complete");
  console.log("\nNext steps:");
  console.log("  npm run dev           - start the API");
  console.log("  npm run ingest-event  - simulate a live event (triggers change stream)");
  console.log("\nTry the API:");
  console.log("  curl http://localhost:3000/developers/dev_alice/stats");
  console.log("  curl http://localhost:3000/developers/dev_alice/velocity");
  console.log("  curl http://localhost:3000/repos/trending");
  console.log('  curl "http://localhost:3000/activities/search?q=auth"');

  await disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
