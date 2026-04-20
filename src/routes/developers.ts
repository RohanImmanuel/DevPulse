import { Router, Request, Response } from "express";
import { Db } from "mongodb";
import { getDeveloperStats, getRollingVelocity, getStreak } from "../services/analytics";
import { asyncHandler } from "../lib/asyncHandler";
import { developers } from "../db";

export function developerRoutes(db: Db): Router {
  const router = Router();

  router.get(
    "/:id/stats",
    asyncHandler(async (req: Request, res: Response) => {
      const stats = await getDeveloperStats(db, req.params.id);
      if (!stats) return res.status(404).json({ error: "Developer not found" });
      res.json(stats);
    })
  );

  router.get(
    "/:id/velocity",
    asyncHandler(async (req: Request, res: Response) => {
      const days = Math.max(1, Math.min(Number(req.query.days) || 90, 365));
      const data = await getRollingVelocity(db, req.params.id, days);
      // getRollingVelocity returns [] for both "no commits" and "unknown developer"; disambiguate.
      if (data.length === 0) {
        const exists = await developers(db).countDocuments({ developer_id: req.params.id }, { limit: 1 });
        if (!exists) return res.status(404).json({ error: "Developer not found" });
      }
      res.json({ developer_id: req.params.id, days, data });
    })
  );

  router.get(
    "/:id/streak",
    asyncHandler(async (req: Request, res: Response) => {
      const streak = await getStreak(db, req.params.id);
      if (!streak) return res.status(404).json({ error: "Developer not found" });
      res.json({ developer_id: req.params.id, ...streak });
    })
  );

  return router;
}
