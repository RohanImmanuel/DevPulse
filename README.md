# DevPulse

DevPulse ingests GitHub-style events like commits, PRs, issues and reviews for a team of developers and exposes an API for velocity metrics, streak tracking, full-text and semantic search foa a real-time activity feed.

---

## How the data flows

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant activities
    participant activity_search
    participant ChangeStream
    participant SSE

    Client->>API: POST /activities
    API->>activities: insertOne (time-series)
    API->>activity_search: insertOne (with embedding)
    activity_search-->>ChangeStream: triggers on insert
    ChangeStream-->>SSE: fan-out to /feed clients
    SSE-->>Client: data: {...}
```

The spliting of `activities` and `activity_search` is intentional. Time-series collections in MongoDB do not support text indexes, vector indexes or Change Streams. Rather than working around this, I replicated the separation that Atlas itself uses in production: `activities` owns time-range and aggregation queries; `activity_search` is a search mirror that holds the embedding vectors and is watched by the Change Stream.

---

## Collection design

```mermaid
erDiagram
    activities {
        ObjectId _id
        Date timestamp
        object metadata
        object payload
    }
    activity_search {
        ObjectId _id
        ObjectId activity_ref
        Date timestamp
        string developer_id
        string repo
        string event_type
        string description
        number[] description_embedding
    }
    developers {
        ObjectId _id
        string developer_id
        string github_username
        object recent_stats
    }
    repositories {
        ObjectId _id
        string repo
        string primary_language
        number stars
    }
    activities ||--|| activity_search : "mirrored via activity_ref"
    activities }o--|| developers : "metadata.developer_id"
    activities }o--|| repositories : "metadata.repo"
```

`activities` is a time-series collection. MongoDB stores its documents in internal buckets grouped by `metaField` and time window so a range query like "all commits by Alice in the last 7 days" scans a handful of buckets rather than individual documents.

`developers` uses the subset pattern: a `recent_stats` sub-document holds a pre-aggregated 30-day snapshot. The `/stats` endpoint is a single document read. The full history stays in `activities` and only gets touched when you ask for velocity or streak data.

---

## Quickstart

Prerequisites: Docker, Node.js >= 20, npm.

```bash
docker compose up -d
npm install
cp .env.example .env
npm run setup   # creates collections, indexes, seeds 6 months of data (~2 min for embeddings)
npm run dev
```

To skip embedding generation during setup (faster, semantic search returns empty results):

```bash
GENERATE_EMBEDDINGS=false npm run setup
```

---

## API

```
GET  /developers/:id/stats          profile + 30-day snapshot (subset pattern read)
GET  /developers/:id/velocity?days= rolling 7-day commit velocity ($setWindowFields)
GET  /developers/:id/streak         current and longest consecutive-day streak

GET  /activities/search?q=          full-text search over commit messages and PR titles
POST /activities/similar            semantic similarity search, body: { text, developer_id?, limit? }
POST /activities                    ingest a new event

GET  /repos/trending?days=&limit=   repos ranked by activity volume ($group + $lookup)
GET  /feed                          SSE stream of live activity events (Change Stream fan-out)
```

To see the feed working live:

```bash
# terminal 1
curl -N http://localhost:3000/feed

# terminal 2
npm run ingest-event "fix: resolve race condition in write path"
```

---

## Known Issues

**Time-series collections and transactions dont mix:** MongoDB raises an error if you try to include a time-series collection in a multi-document transaction. The `activities` and `activity_search` writes are sequential rather than atomic as a result. So a failed `activity_search` insert leaves an orphaned activity document. On Atlas the search index is maintained automatically so the mirror collection and this trade-off go away.

**Change Streams need a resume token strategy:** Without one a service restart replays every event since the stream was created. I persist the resume token in a `_meta` document after each processed event for which the stream picks up exactly where it left off. The stream also restarts automatically on unexpected close with replica set election and network blip, using the last persisted token.

**`$vectorSearch` is Atlas-only:** Locally the semantic search falls back to cosine similarity computed via `$reduce` over normalised vectors. The results are identical to what `$vectorSearch` returns. What we lose is the HNSW approximate nearest-neighbour index that makes it fast at scale. The index definition is in `vector-index.json` so its ready to deploy on Atlas.

---

## Running on Atlas

1. Set `MONGODB_URI` in `.env` to your Atlas connection string.
2. Deploy the vector index:
   ```bash
   atlas deployments search indexes create --file vector-index.json
   ```
3. Optionally swap the `$text` stage in `search.ts` for `$search` with a `text` operator to get fuzzy matching and autocomplete via Atlas Search.
4. Everything else like time-series, Change Streams and aggregation pipelines works identically on Atlas.
