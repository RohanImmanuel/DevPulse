import { Router, Request, Response } from "express";
import { activityBus } from "../services/stream";

// GET /feed - Server-Sent Events stream backed by the activity_search Change Stream.
// Heartbeats every 15s keep the connection alive through idle periods.
export function feedRoutes(): Router {
  const router = Router();

  router.get("/", (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // disable nginx buffering
    res.flushHeaders();

    const sendEvent = (data: unknown) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    };

    const heartbeat = setInterval(() => {
      res.write(": heartbeat\n\n");
    }, 15_000);

    activityBus.on("activity", sendEvent);

    req.on("close", () => {
      clearInterval(heartbeat);
      activityBus.off("activity", sendEvent);
    });
  });

  return router;
}
