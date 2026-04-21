import { Router, Request, Response } from "express";
import { Db, ObjectId } from "mongodb";
import { textSearch, semanticSearch } from "../services/search";
import { generateEmbedding } from "../services/embeddings";
import { asyncHandler } from "../lib/asyncHandler";
import { activities, activitySearch } from "../db";
import type { Activity } from "../types/activity";
import type { ActivitySearch } from "../types/activity_search";

export function activityRoutes(db: Db): Router {
  const router = Router();

  router.get(
    "/search",
    asyncHandler(async (req: Request, res: Response) => {
      const q = String(req.query.q ?? "").trim();
      if (!q) return res.status(400).json({ error: "q parameter required" });

      const results = await textSearch(db, q, 20);
      res.json({ query: q, count: results.length, results });
    })
  );

  router.post(
    "/similar",
    asyncHandler(async (req: Request, res: Response) => {
      const { text, developer_id, limit } = req.body as {
        text?: string;
        developer_id?: string;
        limit?: number;
      };
      if (!text?.trim()) return res.status(400).json({ error: "text field required" });

      const results = await semanticSearch(db, text, {
        limit: Math.min(Number.isFinite(limit) ? (limit as number) : 10, 50),
        developerId: developer_id,
      });
      res.json({ query: text, count: results.length, results });
    })
  );

  router.post(
    "/",
    asyncHandler(async (req: Request, res: Response) => {
      const body = req.body as Partial<Activity>;
      if (!body.timestamp || !body.metadata || !body.payload) {
        return res.status(400).json({ error: "timestamp, metadata, and payload are required" });
      }
      const { developer_id: devId, repo, event_type, language } = body.metadata;
      if (!devId || !repo || !event_type || !language) {
        return res.status(400).json({ error: "metadata must include developer_id, repo, event_type, and language" });
      }

      const description =
        "message" in body.payload
          ? body.payload.message
          : "title" in body.payload
          ? body.payload.title
          : `${body.metadata.event_type} on ${body.metadata.repo}`;

      const embedding = await generateEmbedding(description);
      const timestamp = new Date(body.timestamp);
      if (isNaN(timestamp.getTime())) {
        return res.status(400).json({ error: "timestamp is not a valid date" });
      }

      const activityId = new ObjectId();

      const doc: Activity = {
        _id: activityId,
        timestamp,
        metadata: body.metadata,
        payload: body.payload,
      };

      const searchDoc: ActivitySearch = {
        activity_ref: activityId,
        timestamp: doc.timestamp,
        developer_id: body.metadata.developer_id,
        repo: body.metadata.repo,
        event_type: body.metadata.event_type,
        description,
        description_embedding: embedding,
      };

      // Time-series collections cannot participate in multi-document transactions
      // (MongoDB limitation). Write sequentially: activities first so the document
      // exists before the Change Stream fires on activity_search.
      await activities(db).insertOne(doc);
      await activitySearch(db).insertOne(searchDoc);

      res.status(201).json({ inserted: true, id: activityId });
    })
  );

  return router;
}
