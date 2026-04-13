import { Db, ObjectId } from "mongodb";
import { activities, developers, repositories, activitySearch } from "../db";
import { generateEmbedding } from "../services/embeddings";
import type { Activity, ActivityPayload, EventType } from "../types/activity";
import type { ActivitySearch } from "../types/activity_search";
import type { Developer, DeveloperStats } from "../types/developer";
import type { Repository } from "../types/repository";

// -----------------------------------------------------------------------
// Seed data generators
// -----------------------------------------------------------------------

const DEVELOPER_SEEDS: Array<Omit<Developer, "_id" | "recent_stats">> = [
  {
    developer_id: "dev_alice",
    github_username: "alice-chen",
    display_name: "Alice Chen",
    avatar_url: "https://avatars.githubusercontent.com/u/1001",
    bio: "Backend engineer obsessed with performance. Loves Rust and distributed systems.",
    location: "London, UK",
    primary_languages: ["TypeScript", "Rust", "Python"],
    joined_at: new Date("2021-03-15"),
    __v: 1,
  },
  {
    developer_id: "dev_bob",
    github_username: "bob-kowalski",
    display_name: "Bob Kowalski",
    avatar_url: "https://avatars.githubusercontent.com/u/1002",
    bio: "Full-stack developer. Building developer tooling at night.",
    location: "Warsaw, Poland",
    primary_languages: ["JavaScript", "TypeScript", "Go"],
    joined_at: new Date("2020-07-22"),
    __v: 1,
  },
  {
    developer_id: "dev_priya",
    github_username: "priya-sharma",
    display_name: "Priya Sharma",
    avatar_url: "https://avatars.githubusercontent.com/u/1003",
    bio: "Data engineer and occasional open source contributor.",
    location: "Bangalore, India",
    primary_languages: ["Python", "Java", "SQL"],
    joined_at: new Date("2022-01-10"),
    __v: 1,
  },
  {
    developer_id: "dev_marco",
    github_username: "marco-ricci",
    display_name: "Marco Ricci",
    avatar_url: "https://avatars.githubusercontent.com/u/1004",
    bio: "DevOps / platform engineering. Kubernetes and observability.",
    location: "Milan, Italy",
    primary_languages: ["Go", "Python", "Bash"],
    joined_at: new Date("2019-11-05"),
    __v: 1,
  },
  {
    developer_id: "dev_fatima",
    github_username: "fatima-al-hassan",
    display_name: "Fatima Al-Hassan",
    avatar_url: "https://avatars.githubusercontent.com/u/1005",
    bio: "Mobile and cross-platform developer. Swift and React Native.",
    location: "Dubai, UAE",
    primary_languages: ["Swift", "TypeScript", "Kotlin"],
    joined_at: new Date("2023-02-28"),
    __v: 1,
  },
];

const REPOS: Repository[] = [
  {
    repo: "acme/api-gateway",
    description: "High-performance API gateway with rate limiting, auth, and request routing",
    primary_language: "Go",
    languages: ["Go", "YAML", "Bash"],
    stars: 342,
    forks: 87,
    topics: ["api-gateway", "performance", "microservices"],
    is_archived: false,
    created_at: new Date("2020-01-10"),
    updated_at: new Date(),
  },
  {
    repo: "acme/data-pipeline",
    description: "Streaming data pipeline for real-time analytics and event processing",
    primary_language: "Python",
    languages: ["Python", "SQL", "Dockerfile"],
    stars: 215,
    forks: 43,
    topics: ["data-engineering", "streaming", "analytics"],
    is_archived: false,
    created_at: new Date("2021-04-22"),
    updated_at: new Date(),
  },
  {
    repo: "acme/web-app",
    description: "Customer-facing web application - React frontend with Node.js backend",
    primary_language: "TypeScript",
    languages: ["TypeScript", "CSS", "HTML"],
    stars: 128,
    forks: 31,
    topics: ["frontend", "react", "web"],
    is_archived: false,
    created_at: new Date("2021-09-15"),
    updated_at: new Date(),
  },
  {
    repo: "acme/mobile-sdk",
    description: "Cross-platform mobile SDK for iOS and Android",
    primary_language: "Swift",
    languages: ["Swift", "Kotlin", "TypeScript"],
    stars: 94,
    forks: 18,
    topics: ["mobile", "ios", "android", "sdk"],
    is_archived: false,
    created_at: new Date("2022-06-01"),
    updated_at: new Date(),
  },
  {
    repo: "acme/infra",
    description: "Infrastructure as code - Terraform modules and Helm charts",
    primary_language: "Go",
    languages: ["Go", "HCL", "YAML"],
    stars: 67,
    forks: 22,
    topics: ["infrastructure", "terraform", "kubernetes"],
    is_archived: false,
    created_at: new Date("2020-03-01"),
    updated_at: new Date(),
  },
];

const COMMIT_MESSAGES = [
  "fix: resolve memory leak in connection pool",
  "feat: add JWT refresh token rotation",
  "refactor: extract auth middleware into separate module",
  "perf: optimise database query with compound index",
  "fix: handle edge case in pagination logic",
  "feat: implement rate limiting with sliding window algorithm",
  "docs: update API reference for v2 endpoints",
  "chore: upgrade dependencies to latest stable versions",
  "fix: correct timezone handling in date serialisation",
  "feat: add support for batch inserts with ordered/unordered mode",
  "refactor: decompose monolithic service into smaller handlers",
  "perf: cache frequently-read config in memory",
  "fix: prevent duplicate event delivery in change stream consumer",
  "feat: add Prometheus metrics endpoint",
  "test: add integration tests for order placement flow",
  "fix: race condition in concurrent write path",
  "feat: implement exponential backoff for retry logic",
  "refactor: migrate from callbacks to async/await throughout",
  "perf: reduce payload size with field projection",
  "fix: schema migration for nullable email field",
  "feat: streaming aggregation pipeline for large result sets",
  "chore: add pre-commit hooks for lint and type-check",
  "fix: off-by-one error in streak calculation",
  "feat: add vector search endpoint for semantic commit lookup",
  "refactor: use discriminated union for event payload types",
];

const PR_TITLES = [
  "Add support for real-time inventory alerts via change streams",
  "Implement vector search for semantic activity queries",
  "Migrate time-series data to dedicated collection",
  "Optimise aggregation pipeline for velocity calculations",
  "Add $setWindowFields for rolling 7-day commit metrics",
  "Refactor authentication layer to use JWT RS256",
  "Introduce schema versioning across all collections",
  "Add multi-document transaction for order placement",
  "Improve connection pool settings for high-throughput workloads",
  "Replace polling with SSE backed by change stream",
];

const ISSUE_TITLES = [
  "Query latency spikes under high concurrency",
  "Change stream cursor closes unexpectedly after idle period",
  "Vector search returns inconsistent scores across replicas",
  "Schema validator rejecting valid documents post-migration",
  "Aggregation pipeline times out on 6-month date range",
  "Resume token lost on service restart",
  "Text index missing weights for PR body field",
];

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function buildPayload(eventType: EventType): ActivityPayload {
  switch (eventType) {
    case "commit":
      return {
        event_type: "commit",
        message: randomFrom(COMMIT_MESSAGES),
        additions: randomInt(5, 300),
        deletions: randomInt(0, 150),
        files_changed: randomInt(1, 12),
        branch: randomFrom(["main", "develop", "feature/new-endpoint", "fix/auth-bug"]),
      };
    case "pr_open":
      return {
        event_type: "pr_open",
        title: randomFrom(PR_TITLES),
        body: "This PR implements the changes discussed in the design review. Closes #" + randomInt(10, 200),
        additions: randomInt(50, 800),
        deletions: randomInt(10, 200),
        base_branch: "main",
      };
    case "pr_merge":
      return {
        event_type: "pr_merge",
        title: randomFrom(PR_TITLES),
        pr_number: randomInt(1, 500),
        commits: randomInt(1, 12),
      };
    case "pr_close":
      return {
        event_type: "pr_close",
        title: randomFrom(PR_TITLES),
        pr_number: randomInt(1, 500),
      };
    case "issue_open":
      return {
        event_type: "issue_open",
        title: randomFrom(ISSUE_TITLES),
        body: "Steps to reproduce: ...",
        labels: randomFrom([["bug"], ["enhancement"], ["bug", "performance"], ["question"]]),
      };
    case "issue_close":
      return {
        event_type: "issue_close",
        title: randomFrom(ISSUE_TITLES),
        issue_number: randomInt(1, 300),
        resolution: randomFrom(["completed", "not_planned", "duplicate"]),
      };
    case "review":
      return {
        event_type: "review",
        pr_number: randomInt(1, 500),
        state: randomFrom(["approved", "changes_requested", "commented"]),
        comments: randomInt(1, 15),
      };
  }
}

function getDescription(payload: ActivityPayload): string {
  switch (payload.event_type) {
    case "commit":
      return payload.message;
    case "pr_open":
    case "pr_merge":
    case "pr_close":
      return payload.title;
    case "issue_open":
    case "issue_close":
      return payload.title;
    case "review":
      return `Code review on PR #${payload.pr_number}`;
  }
}

// -----------------------------------------------------------------------
// Main seed function
// -----------------------------------------------------------------------

export async function seed(db: Db): Promise<void> {
  const generateEmbeddings = process.env.GENERATE_EMBEDDINGS !== "false";

  // --- repositories ---
  const repoCol = repositories(db);
  await repoCol.deleteMany({});
  await repoCol.insertMany(REPOS);
  console.log(`  ${REPOS.length} repositories inserted`);

  // --- developers ---
  const devCol = developers(db);
  await devCol.deleteMany({});

  const emptyStats: DeveloperStats = {
    window_days: 30,
    commits: 0,
    prs_opened: 0,
    prs_merged: 0,
    issues_opened: 0,
    reviews: 0,
    additions: 0,
    deletions: 0,
    top_repos: [],
    top_languages: [],
    updated_at: new Date(),
  };
  const developerDocs: Developer[] = DEVELOPER_SEEDS.map((d) => ({
    ...d,
    recent_stats: { ...emptyStats },
  }));
  await devCol.insertMany(developerDocs);
  console.log(`  ${developerDocs.length} developers inserted`);

  // --- activities ---
  const actCol = activities(db);
  // Time-series collections cannot be dropped; truncate by deleting all docs.
  await actCol.deleteMany({});

  const EVENT_TYPES: EventType[] = [
    "commit", "commit", "commit", "commit", // weighted: commits are most frequent
    "pr_open", "pr_merge", "pr_close",
    "issue_open", "issue_close",
    "review", "review",
  ];
  const LANGUAGES = ["TypeScript", "Python", "Go", "Rust", "Java", "Swift", "Kotlin"];

  const activityDocs: Activity[] = [];
  const searchDocs: ActivitySearch[] = [];
  const DAYS_BACK = 180; // 6 months of history

  for (const dev of DEVELOPER_SEEDS) {
    // Each developer gets between 1-5 events per active day
    // Not every day is active (~70% active days is realistic)
    for (let day = DAYS_BACK; day >= 0; day--) {
      if (Math.random() > 0.7) continue; // ~30% of days have no activity

      const eventsToday = randomInt(1, 5);
      for (let e = 0; e < eventsToday; e++) {
        const activityId = new ObjectId();
        const eventType = randomFrom(EVENT_TYPES);
        const payload = buildPayload(eventType);
        const description = getDescription(payload);

        const ts = daysAgo(day);
        ts.setHours(randomInt(8, 22), randomInt(0, 59), randomInt(0, 59));

        const repo = randomFrom(REPOS).repo;
        const language = randomFrom(dev.primary_languages.length ? dev.primary_languages : LANGUAGES);

        activityDocs.push({
          _id: activityId,
          timestamp: ts,
          metadata: {
            developer_id: dev.developer_id,
            repo,
            event_type: eventType,
            language,
          },
          payload,
        });

        // Mirror into activity_search for text + vector search
        searchDocs.push({
          activity_ref: activityId,
          timestamp: ts,
          developer_id: dev.developer_id,
          repo,
          event_type: eventType,
          description,
        });
      }
    }
  }

  // Generate embeddings for search mirror docs
  if (generateEmbeddings) {
    console.log(`  Generating embeddings for ${searchDocs.length} activities (this takes ~1-2 min)...`);
    for (let i = 0; i < searchDocs.length; i++) {
      searchDocs[i].description_embedding = await generateEmbedding(searchDocs[i].description);
      if ((i + 1) % 50 === 0) {
        process.stdout.write(`    ${i + 1}/${searchDocs.length}\r`);
      }
    }
    console.log(`  Embeddings generated`);
  } else {
    console.log("  Skipping embedding generation (GENERATE_EMBEDDINGS=false)");
  }

  // Batch insert activities
  const BATCH = 500;
  for (let i = 0; i < activityDocs.length; i += BATCH) {
    await actCol.insertMany(activityDocs.slice(i, i + BATCH));
  }
  console.log(`  ${activityDocs.length} activity documents inserted`);

  // Batch insert search mirror
  const searchCol = activitySearch(db);
  await searchCol.deleteMany({});
  for (let i = 0; i < searchDocs.length; i += BATCH) {
    await searchCol.insertMany(searchDocs.slice(i, i + BATCH));
  }
  console.log(`  ${searchDocs.length} activity_search mirror documents inserted`);

  // --- refresh developer stats (subset pattern) ---
  console.log("  Refreshing developer stats (subset pattern)...");
  const thirtyDaysAgo = daysAgo(30);

  await Promise.all(
    DEVELOPER_SEEDS.map(async (dev) => {
      const stats = await actCol
        .aggregate([
          {
            $match: {
              "metadata.developer_id": dev.developer_id,
              timestamp: { $gte: thirtyDaysAgo },
            },
          },
          {
            $group: {
              _id: "$metadata.developer_id",
              commits: { $sum: { $cond: [{ $eq: ["$metadata.event_type", "commit"] }, 1, 0] } },
              prs_opened: { $sum: { $cond: [{ $eq: ["$metadata.event_type", "pr_open"] }, 1, 0] } },
              prs_merged: { $sum: { $cond: [{ $eq: ["$metadata.event_type", "pr_merge"] }, 1, 0] } },
              issues_opened: { $sum: { $cond: [{ $eq: ["$metadata.event_type", "issue_open"] }, 1, 0] } },
              reviews: { $sum: { $cond: [{ $eq: ["$metadata.event_type", "review"] }, 1, 0] } },
              additions: { $sum: { $ifNull: ["$payload.additions", 0] } },
              deletions: { $sum: { $ifNull: ["$payload.deletions", 0] } },
              top_repos: { $addToSet: "$metadata.repo" },
              top_languages: { $addToSet: "$metadata.language" },
            },
          },
        ])
        .toArray();

      if (stats.length > 0) {
        const s = stats[0];
        await devCol.updateOne(
          { developer_id: dev.developer_id },
          {
            $set: {
              recent_stats: {
                window_days: 30,
                commits: s.commits,
                prs_opened: s.prs_opened,
                prs_merged: s.prs_merged,
                issues_opened: s.issues_opened,
                reviews: s.reviews,
                additions: s.additions,
                deletions: s.deletions,
                top_repos: (s.top_repos as string[]).slice(0, 5),
                top_languages: (s.top_languages as string[]).slice(0, 5),
                updated_at: new Date(),
              },
            },
          }
        );
      }
    })
  );
  console.log("  Developer stats refreshed (subset pattern)");
}
