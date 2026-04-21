import { Db } from "mongodb";
import { activitySearch } from "../db";
import { generateEmbedding } from "./embeddings";

// Full-text search over the activity_search collection.
// On Atlas, replace the $text stage with $search for fuzzy matching and autocomplete.
export async function textSearch(db: Db, query: string, limit = 20) {
  return activitySearch(db)
    .aggregate([
      { $match: { $text: { $search: query } } },
      { $addFields: { score: { $meta: "textScore" } } },
      { $sort: { score: -1 } },
      { $limit: limit },
      {
        $project: {
          _id: 0,
          activity_ref: 1,
          timestamp: 1,
          developer_id: 1,
          repo: 1,
          event_type: 1,
          description: 1,
          score: 1,
        },
      },
    ])
    .toArray();
}

// Semantic similarity search using cosine similarity computed via $reduce.
// On Atlas, this becomes a $vectorSearch stage using the HNSW index in vector-index.json.
export async function semanticSearch(
  db: Db,
  queryText: string,
  options: { limit?: number; developerId?: string } = {}
) {
  const { limit = 10, developerId } = options;
  const queryVector = await generateEmbedding(queryText);

  const matchStage = developerId
    ? { $match: { developer_id: developerId, description_embedding: { $exists: true } } }
    : { $match: { description_embedding: { $exists: true } } };

  // Dot product of two normalised vectors == cosine similarity
  return activitySearch(db)
    .aggregate([
      matchStage,
      {
        $addFields: {
          vector_score: {
            $reduce: {
              input: { $range: [0, { $size: "$description_embedding" }] },
              initialValue: 0,
              in: {
                $add: [
                  "$$value",
                  {
                    $multiply: [
                      { $arrayElemAt: ["$description_embedding", "$$this"] },
                      { $arrayElemAt: [queryVector, "$$this"] },
                    ],
                  },
                ],
              },
            },
          },
        },
      },
      { $sort: { vector_score: -1 } },
      { $limit: limit },
      {
        $project: {
          _id: 0,
          activity_ref: 1,
          timestamp: 1,
          developer_id: 1,
          repo: 1,
          event_type: 1,
          description: 1,
          vector_score: 1,
        },
      },
    ])
    .toArray();
}
