import { Router, Request, Response } from "express";
import { Db } from "mongodb";
import { activities } from "../db";
import { asyncHandler } from "../lib/asyncHandler";

export function repositoryRoutes(db: Db): Router {
  const router = Router();

  router.get(
    "/trending",
    asyncHandler(async (req: Request, res: Response) => {
      const days = Math.max(1, Math.min(Number(req.query.days) || 7, 90));
      const limit = Math.max(1, Math.min(Number(req.query.limit) || 10, 50));

      const since = new Date();
      since.setDate(since.getDate() - days);

      const results = await activities(db)
        .aggregate([
          { $match: { timestamp: { $gte: since } } },
          {
            $group: {
              _id: "$metadata.repo",
              total_events: { $sum: 1 },
              commits: { $sum: { $cond: [{ $eq: ["$metadata.event_type", "commit"] }, 1, 0] } },
              prs: { $sum: { $cond: [{ $in: ["$metadata.event_type", ["pr_open", "pr_merge"]] }, 1, 0] } },
              unique_contributors: { $addToSet: "$metadata.developer_id" },
              languages: { $addToSet: "$metadata.language" },
            },
          },
          { $sort: { total_events: -1 } },
          { $limit: limit },
          {
            $lookup: {
              from: "repositories",
              localField: "_id",
              foreignField: "repo",
              as: "repo_info",
              pipeline: [
                { $project: { description: 1, stars: 1, primary_language: 1, topics: 1, _id: 0 } },
              ],
            },
          },
          {
            $project: {
              _id: 0,
              repo: "$_id",
              total_events: 1,
              commits: 1,
              prs: 1,
              contributor_count: { $size: "$unique_contributors" },
              languages: 1,
              info: { $arrayElemAt: ["$repo_info", 0] },
            },
          },
        ])
        .toArray();

      res.json({ days, results });
    })
  );

  return router;
}
