import { Db } from "mongodb";

// Safe to call multiple times; skips existing collections.
export async function createCollections(db: Db): Promise<void> {
  const existing = new Set((await db.listCollections().toArray()).map((c) => c.name));

  // activities: time-series collection
  // Bucket-based storage improves range-scan performance vs a plain collection at scale.
  if (!existing.has("activities")) {
    await db.createCollection("activities", {
      timeseries: {
        timeField: "timestamp",
        metaField: "metadata",
        granularity: "hours",
      },
    });
    console.log("  activities (time-series)");
  }

  // developers: schema-validated
  if (!existing.has("developers")) {
    await db.createCollection("developers", {
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["developer_id", "github_username", "display_name", "recent_stats", "joined_at"],
          properties: {
            developer_id: { bsonType: "string" },
            github_username: { bsonType: "string" },
            display_name: { bsonType: "string" },
            recent_stats: {
              bsonType: "object",
              required: ["window_days", "commits", "updated_at"],
              properties: {
                window_days: { bsonType: "number" },
                commits: { bsonType: "number" },
                updated_at: { bsonType: "date" },
              },
            },
            joined_at: { bsonType: "date" },
          },
        },
      },
      validationAction: "warn",
    });
    console.log("  developers (with $jsonSchema validator)");
  }

  // activity_search: regular collection for text + vector indexes.
  // Time-series collections don't support text or vector indexes; this mirrors
  // the Atlas Search separation used on a real Atlas cluster.
  if (!existing.has("activity_search")) {
    await db.createCollection("activity_search");
    console.log("  activity_search (text + vector search mirror)");
  }

  // repositories
  if (!existing.has("repositories")) {
    await db.createCollection("repositories", {
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["repo", "description", "primary_language"],
          properties: {
            repo: { bsonType: "string" },
            description: { bsonType: "string" },
            primary_language: { bsonType: "string" },
          },
        },
      },
      validationAction: "warn",
    });
    console.log("  repositories");
  }
}
