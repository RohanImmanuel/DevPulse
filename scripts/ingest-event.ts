// Simulates a live GitHub event. Run while `npm run dev` is active to see
// the Change Stream fire and /feed receive the event.
import "dotenv/config";
import { ObjectId } from "mongodb";
import { connect, disconnect, activities, activitySearch } from "../src/db";
import { generateEmbedding } from "../src/services/embeddings";
import type { Activity } from "../src/types/activity";
import type { ActivitySearch } from "../src/types/activity_search";

async function main() {
  const db = await connect();

  const message = process.argv[2] ?? "feat: add vector search endpoint for semantic activity lookup";

  const activityId = new ObjectId();
  const embedding = await generateEmbedding(message);

  const doc: Activity = {
    _id: activityId,
    timestamp: new Date(),
    metadata: {
      developer_id: "dev_alice",
      repo: "acme/api-gateway",
      event_type: "commit",
      language: "TypeScript",
    },
    payload: {
      event_type: "commit",
      message,
      additions: 87,
      deletions: 12,
      files_changed: 4,
      branch: "feature/vector-search",
    },
  };

  const searchDoc: ActivitySearch = {
    activity_ref: activityId,
    timestamp: doc.timestamp,
    developer_id: "dev_alice",
    repo: "acme/api-gateway",
    event_type: "commit",
    description: message,
    description_embedding: embedding,
  };

  // Time-series collections cannot participate in multi-document transactions.
  // Write activities first so the document exists before the Change Stream fires.
  await activities(db).insertOne(doc);
  await activitySearch(db).insertOne(searchDoc);

  console.log(`Inserted activity: ${activityId}`);
  console.log(`Message: "${message}"`);
  console.log("If the API is running, check /feed for the SSE event.");

  await disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
