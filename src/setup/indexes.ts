import { Db } from "mongodb";
import { activities, developers, repositories, activitySearch } from "../db";

// Creates all indexes following the ESR rule (Equality -> Sort -> Range).
// Time-series collections manage their own internal indexes on metaField and
// timeField; they do not support text, unique, or sparse indexes.
export async function createIndexes(db: Db): Promise<void> {
  const acts = activities(db);
  const devs = developers(db);
  const repos = repositories(db);
  const search = activitySearch(db);

  // activities (time-series)
  await acts.createIndex(
    { "metadata.developer_id": 1, "metadata.event_type": 1, timestamp: -1 },
    { name: "dev_eventtype_time" }
  );
  // ESR: equality on repo, sort on timestamp
  await acts.createIndex(
    { "metadata.repo": 1, timestamp: -1 },
    { name: "repo_time" }
  );
  console.log("  activities indexes");

  // activity_search
  // On Atlas, replace with an Atlas Search index for fuzzy matching and autocomplete.
  await search.createIndex(
    { description: "text" },
    { name: "description_text", default_language: "english" }
  );
  await search.createIndex(
    { developer_id: 1, timestamp: -1 },
    { name: "search_dev_time" }
  );
  await search.createIndex(
    { activity_ref: 1 },
    { unique: true, name: "activity_ref_unique" }
  );
  console.log("  activity_search indexes");

  // developers
  await devs.createIndex({ developer_id: 1 }, { unique: true, name: "developer_id_unique" });
  await devs.createIndex({ github_username: 1 }, { unique: true, name: "github_username_unique" });
  // Partial index: only covers developers with recent activity
  await devs.createIndex(
    { "recent_stats.commits": -1 },
    {
      name: "active_devs_by_commits",
      partialFilterExpression: { "recent_stats.commits": { $gt: 0 } },
    }
  );
  console.log("  developers indexes");

  // repositories
  await repos.createIndex({ repo: 1 }, { unique: true, name: "repo_unique" });
  await repos.createIndex({ primary_language: 1, stars: -1 }, { name: "lang_stars" });
  await repos.createIndex({ topics: 1 }, { name: "topics" });
  console.log("  repositories indexes");

  // Atlas Vector Search index definition is in vector-index.json.
  // On Atlas: atlas deployments search indexes create --file vector-index.json
}
