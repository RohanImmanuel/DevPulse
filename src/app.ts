import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import { connect, disconnect } from "./db";
import { developerRoutes } from "./routes/developers";
import { activityRoutes } from "./routes/activities";
import { repositoryRoutes } from "./routes/repositories";
import { feedRoutes } from "./routes/feed";
import { startChangeStream } from "./services/stream";

const PORT = Number(process.env.PORT) || 3000;

async function main() {
  const db = await connect();
  console.log("Connected to MongoDB");

  const changeStream = await startChangeStream(db);
  console.log("Change stream active");

  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.use("/developers", developerRoutes(db));
  app.use("/activities", activityRoutes(db));
  app.use("/repos", repositoryRoutes(db));
  app.use("/feed", feedRoutes());

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  // Centralised error handler; returns JSON instead of Express's default HTML page.
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err.message, err.stack);
    res.status(500).json({ error: "Internal server error" });
  });

  const server = app.listen(PORT, () => {
    console.log(`DevPulse API running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await changeStream.close();
    await disconnect();
    process.exit(0);
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
